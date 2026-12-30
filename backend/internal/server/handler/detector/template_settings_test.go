package detector

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/zsleyer/encounty/backend/internal/state"
)

// TestTemplateSettingsSurviveCopyAndExport guards against a per-template
// setting being forgotten in one of the hand-written field lists: copying from
// another hunt, exporting to a file and importing that file again.
func TestTemplateSettingsSurviveCopyAndExport(t *testing.T) {
	mux, deps := newTestMux(t)
	dbID, _ := deps.detectorDB.SaveTemplateImage("src", makePNGBytes(t), 0)
	mode := "region"
	addTestPokemonWithConfig(t, deps, "src", "Charmander", &state.DetectorConfig{
		Templates: []state.DetectorTemplate{{
			TemplateDBID: dbID, Regions: []state.MatchedRegion{{Type: "image"}}, HysteresisMode: &mode,
		}},
	})
	addTestPokemon(t, deps, "tgt", "Pikachu")

	do := func(req *http.Request) *httptest.ResponseRecorder {
		t.Helper()
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf(msgWant200Body, w.Code, w.Body.String())
		}
		return w
	}
	do(httptest.NewRequest(http.MethodPost, pathImportTemplatesTgt, jsonBody(t, importTemplatesRequest{SourcePokemonID: "src"})))

	archive := do(httptest.NewRequest(http.MethodGet, "/api/detector/src/export_templates", nil)).Body.Bytes()
	var form bytes.Buffer
	mw := multipart.NewWriter(&form)
	part, err := mw.CreateFormFile("file", "a.encounty-templates")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = part.Write(archive)
	_ = mw.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/detector/tgt/import_templates_file", &form)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	do(req)

	got := findPokemon(deps.stateMgr.GetState(), "tgt").DetectorConfig.Templates
	if len(got) != 2 {
		t.Fatalf("templates = %d, want 2 (copied and imported)", len(got))
	}
	for i, tmpl := range got {
		if tmpl.HysteresisMode == nil || *tmpl.HysteresisMode != "region" {
			t.Errorf("template %d lost its hysteresis mode", i)
		}
	}
}
