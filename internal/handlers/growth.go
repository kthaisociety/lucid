package handlers

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/kthaisociety/lucid/internal/deals"
)

// The growth team's board (docs/adr/0012) and outreach (docs/adr/0021). Every member sees and edits them,
// like the deal log.
func registerGrowth(r *gin.RouterGroup, store *deals.Store) {
	r.GET("/growth/tasks", list(store.ListGrowthTasks))
	r.POST("/growth/tasks", createParsed(deals.ParseGrowthTask, store.CreateGrowthTask))
	r.PATCH("/growth/tasks/:id", patch(deals.ParseGrowthTask, store.UpdateGrowthTask))
	r.DELETE("/growth/tasks/:id", remove(store.DeleteGrowthTask))

	r.GET("/growth/organisations", list(store.ListOrganisations))
	r.POST("/growth/organisations", createParsed(deals.ParseOrganisation, store.CreateOrganisation))
	r.PATCH("/growth/organisations/:id", patch(deals.ParseOrganisation, store.UpdateOrganisation))
	r.DELETE("/growth/organisations/:id", remove(store.DeleteOrganisation))
}

// createParsed makes something from a body that parse reads into columns, as a PATCH to it would be.
func createParsed[Out any](parse func([]byte) (map[string]any, error), save func(context.Context, map[string]any) (Out, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		body, ok := readBody(c)
		if !ok {
			return
		}
		cols, err := parse(body)
		if err != nil {
			fail(c, err)
			return
		}
		out, err := save(c.Request.Context(), cols)
		if err != nil {
			fail(c, err)
			return
		}
		c.JSON(http.StatusCreated, out)
	}
}
