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
	two := 2
	addTestPokemonWithConfig(t, deps, "src", "Charmander", &state.DetectorConfig{
		Templates: []state.DetectorTemplate{{
			TemplateDBID: dbID, Regions: []state.MatchedRegion{{Type: "image"}}, HysteresisMode: &mode, CountPerMatch: &two,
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
		if tmpl.CountPerMatch == nil || *tmpl.CountPerMatch != 2 {
			t.Errorf("template %d lost its count per match", i)
		}
	}
}

// TestMatchCountsPerTemplate covers two templates watched at once: each match
// adds what its own template says, an unset or unknown one adds the hunt step.
func TestMatchCountsPerTemplate(t *testing.T) {
	mux, deps := newTestMux(t)
	addTestPokemonWithConfig(t, deps, "p1", "Pikachu", &state.DetectorConfig{
		Templates: []state.DetectorTemplate{{TemplateDBID: 1}, {TemplateDBID: 2}},
	})
	send := func(method, path string, body map[string]any, want int) {
		t.Helper()
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest(method, path, jsonBody(t, body)))
		if w.Code != want {
			t.Fatalf("%s %s = %d, want %d: %s", method, path, w.Code, want, w.Body.String())
		}
	}
	const second = "/api/detector/p1/template/1"
	send(http.MethodPatch, "/api/detector/p1/template/0", map[string]any{"enabled": true}, http.StatusOK)
	send(http.MethodPatch, second, map[string]any{"enabled": true, "keep_others": true, "count_per_match": 2}, http.StatusOK)
	for _, invalid := range []int{0, -1, maxCountPerMatch + 1} {
		send(http.MethodPatch, second, map[string]any{"count_per_match": invalid}, http.StatusBadRequest)
	}
	for i, tmpl := range findPokemon(deps.stateMgr.GetState(), "p1").DetectorConfig.Templates {
		if tmpl.Enabled == nil || !*tmpl.Enabled {
			t.Errorf("template %d should be active", i)
		}
	}

	total := 0
	for _, tc := range []struct{ templateDBID, adds int }{{1, 1}, {2, 2}, {99, 1}, {0, 1}} {
		send(http.MethodPost, "/api/detector/p1/match", map[string]any{"score": 0.9, "template_db_id": tc.templateDBID}, http.StatusOK)
		total += tc.adds
		if got := findPokemon(deps.stateMgr.GetState(), "p1").Encounters; got != total {
			t.Errorf("after template %d: encounters = %d, want %d", tc.templateDBID, got, total)
		}
	}
}
