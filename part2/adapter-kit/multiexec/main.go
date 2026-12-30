// Command multiexec serves ALL Evaluator adapters in --adapters-dir simultaneously
// on ONE shared ABI 4 Foundation Model with:
//   - ScoreTokensBatch (0-ULP bit-exact identical to ScoreTokens)
//   - FOUNDATION_LANES threads (default: NumCPU, using all 4 InstaBox vCPUs!)
//   - Zero LAZY_SWAP delays (~6-12 MB extra RAM per adapter on one resident Foundation)
//   - Exact adapterexec HTTP wire format (+ GET/HEAD /healthz)
//
// Drop into telegraph-wasm-baseline/cmd/multiexec/main.go and build with:
//   go build -o multiexec ./cmd/multiexec
package main

import (
	"context"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/ethereum/go-ethereum/crypto"

	"github.com/telegraphprotocol/telegraph-wasm-baseline/pkg/wasm/remote"
	wasmrt "github.com/telegraphprotocol/telegraph-wasm-baseline/pkg/wasm/runtime"
)

const (
	maxRequestBytes   = 2 << 20
	serverReadTimeout = 30 * time.Second
)

var routeTable = []struct {
	prefix string
	family string
}{
	{"/travel", "TRAVEL_DISRUPTION"},
	{"/entity", "ENTITY_EXTRACTION"},
	{"/contract", "CONTRACT_OBLIGATION_AUDIT"},
	{"/weather", "WEATHER_FORECAST_VERIFY"},
	{"/codegen", "CODE_GENERATION"},
	{"/urlscan", "URL_SCAN"},
	{"/vulntriage", "VULNERABILITY_TRIAGE"},
	{"/plagiarism", "PLAGIARISM_DETECTION"},
	{"/airquality", "AIR_QUALITY_INDEX"},
	{"/secreview", "SECURITY_REVIEW"},
}

type tokensItem struct {
	Tokens []int64 `json:"tokens"`
}

type batchRequest struct {
	Batch          []json.RawMessage `json:"batch"`
	FoundationHash string            `json:"foundation_hash"`
	AdapterHash    string            `json:"adapter_hash"`
	TokenizerHash  string            `json:"tokenizer_hash"`
	InputRoot      string            `json:"input_root"`
}

type loadedAdapter struct {
	prefix string
	family string
	rt     *wasmrt.LoRARuntime
	id     wasmrt.ScoreIdentity
	keccak string
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func makeAdapterHandler(a *loadedAdapter) http.HandlerFunc {
	id := a.id
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "POST a batch request"})
			return
		}
		var req batchRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		if req.Batch == nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": `this executor implements the batch request only: POST {"batch": [...]}`})
			return
		}

		results := make([]map[string]any, len(req.Batch))
		tokens := make([][]int64, len(req.Batch))
		validIdx := make([]int, 0, len(req.Batch))
		validSeqs := make([][]int64, 0, len(req.Batch))
		start := time.Now()

		for i, raw := range req.Batch {
			var it tokensItem
			if err := json.Unmarshal(raw, &it); err != nil {
				results[i] = map[string]any{"error": "bad item: " + err.Error()}
				continue
			}
			tokens[i] = it.Tokens
			validIdx = append(validIdx, i)
			validSeqs = append(validSeqs, it.Tokens)
		}

		if len(validSeqs) > 0 {
			// Primary fast path: single ragged batch (0-ULP bit-exact to ScoreTokens).
			scores, err := a.rt.ScoreTokensBatch(r.Context(), validSeqs)
			if err == nil && len(scores) == len(validSeqs) {
				for k, s := range scores {
					results[validIdx[k]] = map[string]any{"score": s.Bits()}
				}
			} else {
				// Safe fallback if one malformed item causes the whole batch to fail.
				if err != nil {
					log.Printf("route=%s batch=%d batch err (%v) -> falling back per-item", a.prefix, len(validSeqs), err)
				}
				for k, seq := range validSeqs {
					idx := validIdx[k]
					s, ierr := a.rt.ScoreTokens(r.Context(), seq)
					if ierr != nil {
						results[idx] = map[string]any{"error": ierr.Error()}
						continue
					}
					results[idx] = map[string]any{"score": s.Bits()}
				}
			}
		}

		body := map[string]any{"results": results}
		if req.FoundationHash != "" || req.AdapterHash != "" || req.TokenizerHash != "" {
			body["foundation_hash"], body["adapter_hash"], body["tokenizer_hash"] = id.FoundationHash, id.AdapterHash, id.TokenizerHash
			if req.FoundationHash != id.FoundationHash || req.AdapterHash != id.AdapterHash || req.TokenizerHash != id.TokenizerHash {
				log.Printf("WARNING route=%s: node asked for (%q, %q, %q) != running (%q, %q, %q)",
					a.prefix, req.FoundationHash, req.AdapterHash, req.TokenizerHash,
					id.FoundationHash, id.AdapterHash, id.TokenizerHash)
			}
		}
		if req.InputRoot != "" {
			body["input_root"] = remote.BatchInputRoot(tokens)
		}
		log.Printf("route=%s family=%s batch=%d valid=%d in %s",
			a.prefix, a.family, len(req.Batch), len(validSeqs), time.Since(start).Round(time.Millisecond))
		writeJSON(w, http.StatusOK, body)
	}
}

func resolveLanes() int {
	if v := strings.TrimSpace(os.Getenv("FOUNDATION_LANES")); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n >= 1 && n <= wasmrt.MaxFoundationLanes {
			return n
		}
	}
	n := runtime.NumCPU()
	if n < 1 {
		return 1
	}
	if n > wasmrt.MaxFoundationLanes {
		return wasmrt.MaxFoundationLanes
	}
	return n
}

func main() {
	adaptersDir := flag.String("adapters-dir", "/opt/telegraph/adapters", "directory containing <FAMILY>.safetensors")
	listen := flag.String("listen", "0.0.0.0:8080", "listen address")
	flag.Parse()

	ctx := context.Background()
	cfg, err := wasmrt.FoundationConfigFromEnv("")
	if err != nil {
		log.Fatalf("multiexec: env config: %v", err)
	}
	if !cfg.Enabled() {
		log.Fatal("multiexec: set FOUNDATION_MODEL_PATH/HASH and FOUNDATION_ENGINE_WASM_PATH/HASH")
	}

	rawMan, err := os.ReadFile(cfg.ModelPath)
	if err != nil {
		log.Fatalf("multiexec: read manifest: %v", err)
	}
	var manifest wasmrt.FoundationManifest
	if err := json.Unmarshal(rawMan, &manifest); err != nil {
		log.Fatalf("multiexec: parse manifest: %v", err)
	}
	if manifest.MaxTokens != 512 || manifest.Model != "lytang/MiniCheck-DeBERTa-v3-Large" {
		log.Fatalf("multiexec: expected released 512-token MiniCheck foundation, got %q (%d)", manifest.Model, manifest.MaxTokens)
	}

	// Collect all available packages first so we can pull the pinned tokenizer digest.
	type pkgEntry struct {
		prefix string
		family string
		path   string
		bytes  []byte
		tokSH  string
	}
	var found []pkgEntry
	for _, rt := range routeTable {
		p := filepath.Join(*adaptersDir, rt.family+".safetensors")
		b, rerr := os.ReadFile(p)
		if rerr != nil {
			continue
		}
		h, _, herr := wasmrt.ParseLoRAHeader(b)
		if herr != nil {
			log.Printf("skip %s: invalid lora header: %v", p, herr)
			continue
		}
		if h.MaxTokens > 512 {
			log.Printf("skip %s: max_tokens=%d > 512", p, h.MaxTokens)
			continue
		}
		found = append(found, pkgEntry{prefix: rt.prefix, family: rt.family, path: p, bytes: b, tokSH: h.TokenizerHash})
	}
	if len(found) == 0 {
		log.Fatalf("multiexec: no valid .safetensors found in %s", *adaptersDir)
	}

	cfg.TokenizerSH = found[0].tokSH
	cfg.Lanes = resolveLanes()
	log.Printf("multiexec: loading ONE shared ABI 4 Foundation (lanes=%d, mem_mib=%d) for %d adapters...",
		cfg.Lanes, cfg.MemoryMiB, len(found))

	f, err := wasmrt.LoadFoundation(ctx, cfg)
	if err != nil {
		log.Fatalf("multiexec: LoadFoundation: %v", err)
	}

	adapters := make(map[string]*loadedAdapter, len(found))
	var activeFamilies, routes []string
	for _, e := range found {
		lrt, lerr := wasmrt.NewLoRARuntime(ctx, f, e.bytes, "")
		if lerr != nil {
			log.Fatalf("multiexec: NewLoRARuntime(%s): %v", e.family, lerr)
		}
		kk := "0x" + hex.EncodeToString(crypto.Keccak256(e.bytes))
		a := &loadedAdapter{prefix: e.prefix, family: e.family, rt: lrt, id: lrt.Identity(), keccak: kk}
		adapters[e.prefix] = a
		activeFamilies = append(activeFamilies, e.family)
		routes = append(routes, e.prefix)
		log.Printf("loaded %s -> %s/runnable keccak256=%s max_tokens=%d guest_bytes=%d",
			e.family, e.prefix, kk, lrt.MaxTokens(), lrt.GuestBytes())
	}
	sort.Strings(activeFamilies)
	sort.Strings(routes)

	handlers := make(map[string]http.HandlerFunc, len(adapters))
	for prefix, a := range adapters {
		handlers[prefix] = makeAdapterHandler(a)
	}

	mux := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" || r.URL.Path == "/healthz" || r.URL.Path == "/health" {
			if r.Method == http.MethodHead {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusOK)
				return
			}
			writeJSON(w, http.StatusOK, map[string]any{
				"ok":              true,
				"mode":            "multiexec",
				"batch":           true,
				"lazy_swap":       false,
				"lanes":           cfg.Lanes,
				"engine_hash":     f.EngineHash(),
				"foundation_hash": f.Hash(),
				"active_families": activeFamilies,
				"routes":          routes,
			})
			return
		}
		for prefix, h := range handlers {
			if r.URL.Path == prefix || r.URL.Path == prefix+"/runnable" || strings.HasPrefix(r.URL.Path, prefix+"/") {
				h(w, r)
				return
			}
		}
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "unknown adapter route"})
	})

	srv := &http.Server{
		Addr:        *listen,
		Handler:     http.MaxBytesHandler(mux, maxRequestBytes),
		ReadTimeout: serverReadTimeout,
		// WriteTimeout=0 so large devnode evaluation batches never get cut off mid-flight.
		WriteTimeout: 0,
	}
	log.Printf("multiexec ready on %s (routes=%v, lanes=%d, batch=true, lazy_swap=false)", *listen, routes, cfg.Lanes)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("multiexec: %v", err)
	}
	fmt.Println("shutdown")
}
