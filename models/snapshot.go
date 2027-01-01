package models

import (
	"context"
	"encoding/json"
	"fmt"
	"maps"
	"slices"
	"strings"
	"uuid"

	"go.laravel.com/db"
)

// Snapshot is a row and everything the database deletes or changes along with
// it, so that deleting it can be undone. What that takes in is read from the
// foreign keys, so a new table needs nothing here.
type Snapshot struct {
	// Rows are those that are deleted, the row itself first.
	Rows []SnapshotRows `json:"rows"`
	// Links are the columns of other rows that are set to null.
	Links []SnapshotLink `json:"links"`
	// Stage is the kind of status an issue or a sprint had, to find another of
	// that kind should its own be gone.
	Stage int `json:"stage"`
}

type SnapshotRows struct {
	Table string        `json:"table"`
	Rows  []SnapshotRow `json:"rows"`
}

type SnapshotRow map[string]json.RawMessage

type SnapshotLink struct {
	Table  string    `json:"table"`
	Column string    `json:"column"`
	ID     uuid.UUID `json:"id"`
	Value  uuid.UUID `json:"value"`
}

type foreignKey struct {
	Table      string
	Column     string
	References string
	// OnDelete is PostgreSQL's letter: c cascades, n sets null, a refuses.
	OnDelete string
	Required bool
	HasID    bool
}

// theirOwn are the tables whose rows DeleteAccount deletes, each with the column
// that says whose they are.
var theirOwn = map[string]string{
	"activities":      "created_by_id",
	"attachments":     "created_by_id",
	"comments":        "created_by_id",
	"notifications":   "actor_id",
	"project_updates": "created_by_id",
}

func foreignKeys(ctx context.Context) ([]foreignKey, error) {
	return db.Select[foreignKey](ctx, `select
			c.conrelid::regclass::text as "table",
			a.attname::text as "column",
			c.confrelid::regclass::text as "references",
			c.confdeltype::text as on_delete,
			a.attnotnull as required,
			exists (
				select 1 from pg_attribute where attrelid = c.conrelid and attname = 'id' and not attisdropped
			) as has_id
		from pg_constraint c
		join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
		where c.contype = 'f' and cardinality(c.conkey) = 1
			and c.connamespace = current_schema()::regnamespace
		order by 1, 2`)
}

// TakeSnapshot reads the row and all that hangs off it. Take it before changing
// anything for the deletion. It locks them, so that nothing can be added to them
// in between, which the deletion would take and the snapshot would lack.
func TakeSnapshot(ctx context.Context, table string, id uuid.UUID) (Snapshot, error) {
	var snapshot Snapshot
	keys, err := foreignKeys(ctx)
	if err != nil {
		return snapshot, err
	}

	seen := map[string]bool{}
	take := func(table, column string, ids []uuid.UUID) ([]uuid.UUID, error) {
		found, err := db.Select[string](ctx,
			fmt.Sprintf(`select to_jsonb(t)::text from %s t where t.%s in (?) for update`, table, column), db.In(ids))
		if err != nil {
			return nil, err
		}

		var rows []SnapshotRow
		var taken []uuid.UUID
		for _, text := range found {
			var row SnapshotRow
			if err := json.Unmarshal([]byte(text), &row); err != nil {
				return nil, err
			}
			key := table + text
			if seen[key] {
				continue
			}
			seen[key] = true
			rows = append(rows, row)
			if id := row.id("id"); id != nil {
				taken = append(taken, *id)
			}
		}
		if len(rows) > 0 {
			snapshot.Rows = append(snapshot.Rows, SnapshotRows{Table: table, Rows: rows})
		}

		return taken, nil
	}

	type step struct {
		table string
		ids   []uuid.UUID
	}
	ids, err := take(table, "id", []uuid.UUID{id})
	if err != nil {
		return snapshot, err
	}
	for steps := []step{{table, ids}}; len(steps) > 0; steps = steps[1:] {
		gone := steps[0]
		if len(gone.ids) == 0 {
			continue
		}
		for _, key := range keys {
			if key.References != gone.table {
				continue
			}
			switch {
			case key.OnDelete == "c":
				ids, err := take(key.Table, key.Column, gone.ids)
				if err != nil {
					return snapshot, err
				}
				steps = append(steps, step{key.Table, ids})
			case key.OnDelete == "n" && key.HasID:
				links, err := db.Select[SnapshotLink](ctx,
					fmt.Sprintf(`select '%s' as "table", '%s' as "column", id, %s as value from %s where %s in (?)`,
						key.Table, key.Column, key.Column, key.Table, key.Column), db.In(gone.ids))
				if err != nil {
					return snapshot, err
				}
				snapshot.Links = append(snapshot.Links, links...)
			}
		}
	}

	return snapshot, nil
}

// Root is the row that was deleted, which brought the others with it.
func (s *Snapshot) Root() SnapshotRow { return s.Rows[0].Rows[0] }

// Put inserts the rows again. Where they name something deleted since, it does
// what the database would have done to them then: the row stays away, or the
// column is null. It returns the files of the attachments that stayed away.
func (s *Snapshot) Put(ctx context.Context) ([]Attachment, error) {
	keys, err := foreignKeys(ctx)
	if err != nil {
		return nil, err
	}

	tables := map[string][]SnapshotRow{}
	for _, group := range s.Rows {
		tables[group.Table] = append(tables[group.Table], group.Rows...)
	}

	var files []Attachment
	for len(tables) > 0 {
		table := nextTable(tables, keys)
		rows, dropped, err := withoutMissing(ctx, table, tables[table], keys)
		if err != nil {
			return nil, err
		}
		delete(tables, table)

		if table == "attachments" {
			for _, row := range dropped {
				files = append(files, Attachment{ID: *row.id("id")})
			}
		}
		if len(rows) > 0 {
			if err := insertRows(ctx, table, rows); err != nil {
				return nil, err
			}
		}
	}

	return files, nil
}

// nextTable picks a table whose rows name none of the others still waiting.
func nextTable(tables map[string][]SnapshotRow, keys []foreignKey) string {
	names := slices.Sorted(maps.Keys(tables))
	for _, name := range names {
		if !slices.ContainsFunc(keys, func(key foreignKey) bool {
			_, waiting := tables[key.References]

			return key.Table == name && key.References != name && waiting
		}) {
			return name
		}
	}

	return names[0]
}

func withoutMissing(ctx context.Context, table string, rows []SnapshotRow, keys []foreignKey) (kept, dropped []SnapshotRow, err error) {
	kept = rows
	for again := true; again; {
		again = false
		for _, key := range keys {
			if key.Table != table {
				continue
			}
			var named []uuid.UUID
			for _, row := range kept {
				if id := row.id(key.Column); id != nil {
					named = append(named, *id)
				}
			}
			if len(named) == 0 {
				continue
			}
			found, err := db.Table(key.References).WhereIn("id", named).Pluck[uuid.UUID](ctx, "id")
			if err != nil {
				return nil, nil, err
			}
			if key.References == table {
				for _, row := range kept {
					found = append(found, *row.id("id"))
				}
			}
			there := map[uuid.UUID]bool{}
			for _, id := range found {
				there[id] = true
			}

			var left []SnapshotRow
			for _, row := range kept {
				id := row.id(key.Column)
				switch {
				case id == nil || there[*id]:
				case key.OnDelete != "n" || key.Required,
					key.Column == theirOwn[table]:
					dropped = append(dropped, row)
					// Others of the same table may have named it.
					again = true
					continue
				default:
					row[key.Column] = json.RawMessage("null")
				}
				left = append(left, row)
			}
			kept = left
		}
	}

	return kept, dropped, nil
}

func insertRows(ctx context.Context, table string, rows []SnapshotRow) error {
	existing, err := db.Select[string](ctx, `select column_name::text from information_schema.columns
		where table_schema = current_schema() and table_name = ?`, table)
	if err != nil {
		return err
	}
	// A column added since keeps its default.
	var columns []string
	for _, column := range existing {
		if _, ok := rows[0][column]; ok {
			columns = append(columns, `"`+column+`"`)
		}
	}
	list := strings.Join(columns, ", ")
	data, err := json.Marshal(rows)
	if err != nil {
		return err
	}

	_, err = db.Exec(ctx, fmt.Sprintf(`insert into %s (%s)
		select %s from jsonb_populate_recordset(null::%s, ?::jsonb)
		on conflict do nothing`, table, list, list, table), string(data))

	return err
}

func (r SnapshotRow) id(column string) *uuid.UUID {
	var id *uuid.UUID
	if value, ok := r[column]; ok {
		if err := json.Unmarshal(value, &id); err != nil {
			return nil
		}
	}

	return id
}

func (r SnapshotRow) setID(column string, id uuid.UUID) {
	r[column] = json.RawMessage(`"` + id.String() + `"`)
}
