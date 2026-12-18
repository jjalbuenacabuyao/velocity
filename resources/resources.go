package resources

import (
	"embed"
	"io/fs"
)

//go:embed views
var files embed.FS

var Views = func() fs.FS {
	views, err := fs.Sub(files, "views")
	if err != nil {
		panic(err)
	}

	return views
}()
