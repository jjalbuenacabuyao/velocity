package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

type TagHandler struct {
	tagRepo   *repository.TagRepo
	userRepo  *repository.UserRepo
	validator *helpers.Validator
}

func NewTagHandler(
	tagRepo *repository.TagRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
) *TagHandler {
	return &TagHandler{
		tagRepo:   tagRepo,
		userRepo:  userRepo,
		validator: validator,
	}
}

// Register adds the tag routes to the workspace group. admin gates the writes.
func (h *TagHandler) Register(r gin.IRouter, admin gin.HandlerFunc) {
	g := r.Group("/tags")
	g.GET("", h.GetTagsByWorkspaceID)
	g.POST("", admin, h.CreateTag)
	g.PATCH("/:tagId", admin, h.UpdateTag)
	g.DELETE("/:tagId", admin, h.DeleteTag)
}

func (h *TagHandler) GetTagsByWorkspaceID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	t, err := h.tagRepo.GetTagsByWorkspaceID(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, t)
}

func (h *TagHandler) CreateTag(c *gin.Context) {
	type CreateTagRequest struct {
		Name  string `json:"name" binding:"required"`
		Color string `json:"color" binding:"required"`
	}

	var req CreateTagRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	model := domain.Tag{
		Name:  req.Name,
		Color: req.Color,
	}
	model.CreatedByID = currentUser.ID
	model.WorkspaceID = w.ID

	t, err := h.tagRepo.CreateTag(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, t)
}

func (h *TagHandler) UpdateTag(c *gin.Context) {
	type UpdateTagRequest struct {
		Name  string `json:"name"`
		Color string `json:"color"`
	}

	var req UpdateTagRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	t, err := h.validator.ValidateTagInWorkspace(c.Request.Context(), c.Param("tagId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tag not found"})
		return
	}

	updates := map[string]any{}
	if req.Name != "" {
		updates["name"] = req.Name
	}
	if req.Color != "" {
		updates["color"] = req.Color
	}

	updatedTag, err := h.tagRepo.UpdateTag(c.Request.Context(), t.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedTag)
}

func (h *TagHandler) DeleteTag(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	t, err := h.validator.ValidateTagInWorkspace(c.Request.Context(), c.Param("tagId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tag not found"})
		return
	}

	err = h.tagRepo.DeleteTag(c.Request.Context(), t.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
