    const CSS = `
.drw-root{box-sizing:border-box;display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5}
.drw-top{flex:none;display:flex;align-items:center;gap:3px;padding:8px 10px 0;border-bottom:.5px solid var(--dsw-alias-border-l1);flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
.drw-top-tabs{flex:1 0 auto;display:flex;gap:2px;min-width:max-content}
.drw-top-tab{position:relative;border:none;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;font-weight:500;padding:6px 8px 8px;border-radius:8px 8px 0 0;cursor:pointer;white-space:nowrap}
.drw-top-tab:hover{color:var(--dsw-alias-label-primary)}
.drw-top-tab[aria-selected=true]{color:var(--dsw-alias-label-primary)}
.drw-top-tab[aria-selected=true]::after{content:"";position:absolute;left:8px;right:8px;bottom:-1px;height:2px;border-radius:2px;background:var(--dsw-alias-brand-primary)}
.drw-spoiler-btn{flex:none;display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 8px;border:none;border-radius:999px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer}
.drw-spoiler-btn:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}
.drw-spoiler-btn[data-on=true]{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent)}
.drw-spoiler-btn[data-compact=true]{width:26px;padding:0;justify-content:center}
.drw-spoiler-btn[data-compact=true] .drw-spoiler-label{display:none}
.drw-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scroll-behavior:smooth}
.drw-page-body{padding:14px 14px 26px;display:flex;flex-direction:column;gap:16px}
.drw-hero{display:flex;flex-direction:column;gap:4px;padding:4px 2px 0}
.drw-hero h2{margin:0;font-size:16px;font-weight:650;letter-spacing:-.01em}
.drw-hero p{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px}
.drw-lock-note{display:flex;align-items:flex-start;gap:5px;padding:6px 8px;margin-top:4px!important;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent);color:var(--dsw-alias-state-success-primary)!important;font-size:11px!important;line-height:1.45}
.drw-lock-note svg{margin-top:1px;flex:none}
.drw-upload{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:22px 16px;border:1px dashed var(--dsw-alias-border-l2);border-radius:14px;background:linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-brand-primary) 4%,transparent),transparent);color:var(--dsw-alias-label-secondary);text-align:center;cursor:pointer;transition:background .12s,border-color .12s}
.drw-upload:hover,.drw-upload[data-active=true]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent);border-color:var(--dsw-alias-brand-primary)}
.drw-upload:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.drw-upload[aria-busy=true]{opacity:.65;cursor:progress}
.drw-upload-btn{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 14px;border-radius:999px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-size:13px;font-weight:500}
.drw-upload-formats{font-size:11.5px;opacity:.8}
.drw-section{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 2px 0}
.drw-section-title{display:inline-flex;align-items:baseline;gap:6px;font-size:12.5px;font-weight:650}
.drw-section-count{color:var(--dsw-alias-label-secondary);font-weight:400}
.drw-continue{position:relative;display:flex;flex-direction:column;gap:10px;padding:14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-1);cursor:pointer;text-align:left;font:inherit;color:inherit}
.drw-continue:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2))}
.drw-continue-top{display:flex;align-items:center;gap:10px;min-width:0}
.drw-continue-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.drw-continue-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-continue-meta{color:var(--dsw-alias-label-secondary);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-cta{flex:none;display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 12px;border-radius:999px;border:none;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font:inherit;font-size:12px;font-weight:500;cursor:pointer}
.drw-badge{--tone:var(--dsw-alias-label-secondary);flex:none;width:38px;height:38px;display:inline-flex;align-items:center;justify-content:center;border-radius:11px;color:var(--tone);background:color-mix(in srgb,var(--tone) 14%,transparent)}
.drw-badge[data-kind=pdf]{--tone:var(--dsw-alias-state-error-primary)}
.drw-badge[data-kind=epub]{--tone:var(--dsw-alias-brand-primary)}
.drw-badge[data-kind=sheet],.drw-badge[data-kind=table]{--tone:var(--dsw-alias-state-success-primary)}
.drw-badge[data-kind=text]{--tone:var(--dsw-alias-label-secondary)}
.drw-progress{position:relative;height:4px;border-radius:99px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);overflow:hidden}
.drw-progress>span{position:absolute;inset:0 auto 0 0;border-radius:99px;background:var(--dsw-alias-brand-primary)}
.drw-progress[data-tone=amber]>span{background:#f59e0b}
.drw-list{display:flex;flex-direction:column;border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.drw-row{position:relative;display:flex;align-items:center;min-width:0;transition:background .12s}
.drw-row+.drw-row::before{content:"";position:absolute;top:0;left:56px;right:0;height:.5px;background:var(--dsw-alias-border-l2)}
.drw-row:hover,.drw-row:focus-within{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.drw-row-open{flex:1;min-width:0;display:flex;align-items:center;gap:11px;padding:10px 6px 10px 11px;border:none;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.drw-row-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.drw-row-name{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-row-meta{color:var(--dsw-alias-label-secondary);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-row-del{flex:none;margin-right:7px;opacity:0;transition:opacity .12s}
.drw-row:hover .drw-row-del,.drw-row:focus-within .drw-row-del,.drw-row-del:focus-visible{opacity:1}
@media (hover:none){.drw-row-del{opacity:1}}
.drw-empty{display:flex;flex-direction:column;align-items:center;gap:10px;padding:26px 16px;border:1px dashed var(--dsw-alias-border-l2);border-radius:14px;color:var(--dsw-alias-label-secondary);text-align:center;font-size:12px}
.drw-empty-icon{width:42px;height:42px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent)}
.drw-error{padding:8px 10px;border-radius:9px;color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);font-size:12px}
.drw-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.drw-stat{padding:10px 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:1px}
.drw-stat b{font-size:17px;font-weight:650;letter-spacing:-.02em}
.drw-stat span{color:var(--dsw-alias-label-secondary);font-size:11px}
.drw-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.drw-card{position:relative;display:flex;flex-direction:column;gap:9px;padding:12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-1);color:inherit;font:inherit;text-align:left;cursor:pointer}
.drw-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2))}
.drw-card-top{display:flex;align-items:center;gap:8px;min-width:0}
.drw-card-title{flex:1;min-width:0;font-weight:600;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-card-sub{color:var(--dsw-alias-label-secondary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-card-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;color:var(--dsw-alias-label-secondary);font-size:11px}
.drw-card-del{position:absolute;top:6px;right:6px;opacity:0}
.drw-card:hover .drw-card-del,.drw-card:focus-within .drw-card-del{opacity:1}
.drw-filter{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.drw-chip{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-chip:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.drw-chip[aria-pressed=true]{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent)}
.drw-note-item{display:flex;gap:9px;padding:10px 11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-1);cursor:pointer;text-align:left;font:inherit;color:inherit}
.drw-note-item:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l2))}
.drw-note-bar{flex:none;width:3px;border-radius:99px;background:var(--drw-tone,#f59e0b)}
.drw-note-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.drw-note-quote{font-size:12px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-note-thought{font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-note-meta{display:flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary);font-size:10.5px;min-width:0}
.drw-note-meta span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-link-item{display:flex;flex-direction:column;gap:6px;padding:10px 11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.drw-link-head{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;min-width:0}
.drw-link-head span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-link-pair{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.drw-link-side{padding:7px 8px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);font-size:11px;line-height:1.45;color:var(--dsw-alias-label-secondary);cursor:pointer;border:none;text-align:left;font-family:inherit}
.drw-link-side:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.drw-link-reason{color:var(--dsw-alias-label-secondary);font-size:10.5px}

/* viewer */
.drw-viewer{box-sizing:border-box;position:relative;display:flex;flex-direction:column;height:100%;min-height:0;container-type:inline-size;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px}
.drw-toolbar{flex:none;position:relative;z-index:2;user-select:none;-webkit-user-select:none;min-height:44px;box-sizing:border-box;display:flex;align-items:center;gap:5px;row-gap:4px;padding:6px 14px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 86%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:.5px solid var(--dsw-alias-border-l1);flex-wrap:nowrap;overflow:hidden}
.drw-toolbar-name{flex:1 1 110px;min-width:72px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:12.5px;font-weight:500;margin-right:4px}
@container (max-width:920px){.drw-toolbar>.drw-status{display:none}}
@container (max-width:680px){.drw-toolbar{flex-wrap:wrap}}
.drw-toolbar-sep{flex:none;width:1px;height:20px;margin:0 3px;background:var(--dsw-alias-border-l2)}
.drw-icon-btn{flex:none;min-width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;gap:4px;border:none;background:none;border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0 4px;font:inherit;font-size:12px;transition:background .16s ease,color .16s ease,transform .12s cubic-bezier(.22,1,.36,1)}
.drw-icon-btn:active:not(:disabled){transform:scale(.93)}
.drw-font-select{flex:none;display:inline-flex;align-items:center;gap:2px;height:24px;padding:0 2px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.drw-font-glyph{font:12px var(--drw-serif);color:var(--dsw-alias-label-primary);line-height:1}
.drw-font-select select{max-width:56px;border:none;outline:none;background:none;color:var(--dsw-alias-label-secondary);font:10.5px var(--drw-ui);cursor:pointer;padding:0 1px}
.drw-icon-btn.drw-has-note{position:relative}
.drw-icon-btn.drw-has-note::after{content:"";position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1.5px var(--dsw-alias-bg-base)}
.drw-icon-btn:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}
.drw-icon-btn.is-active{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-icon-btn:disabled{opacity:.38;cursor:default}
.drw-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.drw-mode{flex:none;display:inline-flex;align-items:center;padding:2px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);gap:1px}
.drw-mode button{flex:none;border:none;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;height:22px;padding:0 7px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
.drw-mode button[aria-pressed=true]{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.12)}
.drw-status{flex:none;display:inline-flex;align-items:center;gap:5px;max-width:130px;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary);font-size:11px;font-variant-numeric:tabular-nums;padding:0 4px;white-space:nowrap}
.drw-lanes{flex:none;display:inline-flex;align-items:center;gap:1px;padding:1px;border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent)}
.drw-lanes button{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 7px;border:none;border-radius:6px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer;white-space:nowrap;transition:background .16s ease,color .16s ease,transform .12s ease}
.drw-lanes button:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent)}
.drw-lanes button[aria-selected=true]{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent);font-weight:600}
.drw-lanes button[data-lane=tech][aria-selected=true]{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent)}
.drw-lanes[data-compact] button{height:22px;padding:0 5px}
.drw-lanes[data-compact] button span{display:none}
.drw-body{flex:1;min-height:0;position:relative;display:flex;flex-direction:column}
.drw-pdf-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,var(--dsw-alias-bg-base));padding:${PAGE_INSET}px;box-sizing:border-box;scroll-behavior:smooth}
.drw-pages{display:flex;flex-direction:column;align-items:flex-start;gap:${PAGE_GAP}px;width:max-content;min-width:100%}
.drw-page{position:relative;flex:none;margin:0 auto;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.18);--scale-factor:1}
.drw-page canvas{display:block;position:absolute;inset:0;width:100%;height:100%}
.drw-page .textLayer{position:absolute;text-align:initial;inset:0;overflow:hidden;opacity:1;line-height:1;-webkit-text-size-adjust:none;text-size-adjust:none;forced-color-adjust:none;transform-origin:0 0;z-index:2}
.drw-page .textLayer :is(span,br){color:transparent;position:absolute;white-space:pre;cursor:text;transform-origin:0% 0%}
.drw-page .textLayer span.markedContent{top:0;height:0}
.drw-page .textLayer ::selection{background:color-mix(in srgb,#2f7cf6 38%,transparent)}
.drw-page .textLayer br::selection{background:transparent}
.drw-page .textLayer .endOfContent{display:block;position:absolute;inset:100% 0 0;z-index:-1;cursor:default;-webkit-user-select:none;user-select:none}
.drw-page .textLayer .endOfContent.active{top:0}
.drw-hl-layer{position:absolute;inset:0;z-index:3;pointer-events:none}
.drw-hl{position:absolute;border-radius:2px;pointer-events:auto;cursor:pointer;mix-blend-mode:multiply;opacity:.55;transition:opacity .12s}
.drw-hl-note-pin{position:absolute;z-index:3;display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;padding:0;border:1.5px solid var(--dsw-alias-bg-base);border-radius:50%;background:var(--dsw-alias-brand-primary);color:#fff;cursor:pointer;transform:translate(-50%,-50%);box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto}
.drw-hl-note-pin:hover{transform:translate(-50%,-50%) scale(1.12)}
.drw-hl:hover{opacity:.78}
.drw-hl[data-color=amber]{background:#f59e0b}
.drw-hl[data-color=emerald]{background:#10b981}
.drw-hl[data-color=sky]{background:#0ea5e9}
.drw-hl[data-color=rose]{background:#f43f5e}
.drw-hl-flash{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.drw-paged{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,var(--dsw-alias-bg-base));padding:8px}
.drw-pager{flex:none;display:flex;align-items:center;justify-content:center;gap:8px;height:34px;border-top:.5px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-base) 78%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:var(--dsw-alias-label-secondary);font-size:11.5px;font-variant-numeric:tabular-nums}
.drw-epub-body{flex:1;min-height:0;position:relative;display:flex;flex-direction:column;overflow:hidden;background:transparent}
.drw-epub-stage-wrap{position:relative;flex:1 1 0;min-height:0}
.drw-epub-host{position:absolute;inset:0;overflow:hidden}
.drw-epub-stage-wrap[data-epub-mode=paged] .drw-epub-host{inset:16px 8px 10px 8px}
.drw-epub-note-layer{position:absolute;inset:0;z-index:8;pointer-events:none}
.drw-epub-note-marker{position:absolute;transform:translateY(-50%);pointer-events:auto;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 92%,transparent);color:var(--dsw-alias-brand-primary);font:inherit;font-size:9px;font-weight:700;letter-spacing:.04em;line-height:1;height:17px;padding:0 5px;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.14);white-space:nowrap}
.drw-epub-note-marker:hover,.drw-epub-note-marker.is-open{background:var(--dsw-alias-brand-primary);color:#fff;border-color:transparent}
.drw-viewer[data-drw-note-panel=open] .drw-epub-host{right:286px}
.drw-note-panel{position:absolute;top:38px;right:0;bottom:0;z-index:7;width:286px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;padding:11px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-left:.5px solid var(--dsw-alias-border-l2);box-shadow:-8px 0 24px rgba(0,0,0,.14);animation:drw-slide-right .2s cubic-bezier(.22,1,.36,1)}
.drw-note-panel-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.drw-note-panel-title{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:650}
.drw-note-panel-quote{padding:7px 9px;border-left:3px solid var(--dsw-alias-brand-primary);border-radius:0 8px 8px 0;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.55;max-height:110px;overflow:auto;white-space:pre-wrap}
.drw-note-panel-body{flex:1;min-height:0;overflow:auto;color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-word}
.drw-note-panel-foot{display:flex;justify-content:flex-end}
.drw-note-panel-edit{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;cursor:pointer}
.drw-note-panel-edit:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2));color:var(--dsw-alias-brand-primary)}
html[data-drw-immersive] .drw-note-panel{display:none!important}
html[data-drw-immersive] .drw-viewer[data-drw-note-panel=open] .drw-epub-host{right:0}
.drw-stage-wrap{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.drw-toc{position:absolute;top:0;right:0;bottom:0;z-index:8;width:min(320px,86%);overflow:auto;box-sizing:border-box;padding:8px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay,#14161b) 96%,#14161b);color:#f0f6fc;border-left:1px solid rgba(255,255,255,.12);box-shadow:-6px 0 22px rgba(0,0,0,.38);animation:drw-slide-right .2s cubic-bezier(.22,1,.36,1)}
[data-drw-skin="paper"] .drw-toc,[data-drw-skin="paper"] .drw-rail{background:#ffffff;color:#1f2328}
[data-drw-skin="warm"] .drw-toc,[data-drw-skin="warm"] .drw-rail{background:#f7f1e3;color:#2c251d}
.drw-toc-item{display:block;width:100%;box-sizing:border-box;text-align:left;border:none;background:none;color:inherit;font:inherit;font-size:12px;padding:6px 8px;border-radius:6px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:background .14s ease,padding-left .14s ease}
.drw-toc-item:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);padding-left:11px}
.drw-toc-item.is-active{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent);color:var(--dsw-alias-brand-primary);font-weight:600}
.drw-center{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;color:var(--dsw-alias-label-secondary)}
.drw-spinner{display:inline-flex;align-items:center;gap:7px}
.drw-spinner::before{content:"";width:13px;height:13px;border-radius:50%;border:2px solid color-mix(in srgb,var(--dsw-alias-label-primary) 22%,transparent);border-top-color:var(--dsw-alias-brand-primary);animation:drw-spin .8s linear infinite}
@keyframes drw-spin{to{transform:rotate(360deg)}}
.drw-epub-chapter{padding-bottom:1.2em;margin-bottom:1.2em;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.drw-epub-chapter:last-child{border-bottom:none}
.drw-epub-chapter h1,.drw-epub-chapter h2,.drw-epub-chapter h3{margin:1.1em 0 .55em;line-height:1.35}
.drw-epub-chapter p{margin:0 0 .8em}
.drw-state{padding:22px 16px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px}
.drw-text{max-width:680px;margin:0 auto;padding:8px 12px 40px;font-size:15.5px;line-height:1.85;letter-spacing:.01em;user-select:text;overflow-wrap:anywhere;white-space:pre-wrap}
.drw-md{max-width:680px;margin:0 auto;padding:8px 12px 40px;font-size:15.5px;line-height:1.82;letter-spacing:.01em;user-select:text;overflow-wrap:anywhere}
.drw-md>:first-child{margin-top:0}
.drw-md p,.drw-md ul,.drw-md ol,.drw-md blockquote,.drw-md pre,.drw-md table,.drw-md hr{margin:0 0 .9em}
.drw-md h1,.drw-md h2,.drw-md h3,.drw-md h4,.drw-md h5,.drw-md h6{margin:1.4em 0 .6em;line-height:1.35;font-weight:600}
.drw-md h1{font-size:1.6em;padding-bottom:.3em;border-bottom:.5px solid var(--dsw-alias-border-l2)}
.drw-md h2{font-size:1.35em;padding-bottom:.25em;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.drw-md h3{font-size:1.18em}
.drw-md ul,.drw-md ol{padding-left:1.6em}
.drw-md pre{padding:10px 12px;border-radius:8px;overflow:auto;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);border:.5px solid var(--dsw-alias-border-l1)}
.drw-md code{font:.88em/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:.15em .4em;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-md pre code{padding:0;background:none;font-size:12px;white-space:pre}
.drw-md a{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px}
.drw-md blockquote{padding:.1em 1em;border-left:3px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.drw-md table{display:block;max-width:100%;overflow:auto;border-collapse:collapse;font-size:13px}
.drw-md th,.drw-md td{border:.5px solid var(--dsw-alias-border-l2);padding:4px 10px;vertical-align:top}
.drw-table{border-collapse:collapse;font-size:12px;user-select:text}
.drw-table th,.drw-table td{border:.5px solid var(--dsw-alias-border-l2);padding:4px 8px;text-align:left;vertical-align:top;max-width:360px;overflow-wrap:anywhere}
.drw-table th{position:sticky;top:-12px;background:var(--dsw-alias-bg-overlay);font-weight:600}
.drw-tabs{flex:none;display:flex;gap:2px;padding:6px 10px 0;border-bottom:.5px solid var(--dsw-alias-border-l1);overflow-x:auto}
.drw-tab{flex:none;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:none;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;padding:4px 10px;border-radius:6px 6px 0 0;cursor:pointer}
.drw-tab[aria-selected=true]{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-drawer{position:absolute;top:0;right:0;bottom:0;z-index:4;width:min(340px,92%);overflow:auto;background:var(--dsw-alias-bg-base);border-left:.5px solid var(--dsw-alias-border-l2);box-shadow:-8px 0 24px rgba(0,0,0,.2);padding:10px;display:flex;flex-direction:column;gap:8px;animation:drw-slide-right .2s cubic-bezier(.22,1,.36,1)}
.drw-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:600;font-size:12.5px;padding:2px 2px 4px}
.drw-rail{position:absolute;top:0;right:0;bottom:0;z-index:9;width:min(300px,90%);display:flex;flex-direction:column;gap:8px;padding:9px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay,#14161b) 96%,#14161b);color:#f0f6fc;border-left:1px solid rgba(255,255,255,.12);box-shadow:-10px 0 30px rgba(0,0,0,.38);animation:drw-slide-right .2s cubic-bezier(.22,1,.36,1)}
.drw-rail-head{display:flex;align-items:center;gap:7px;min-width:0}
.drw-rail-title{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:650;white-space:nowrap}
.drw-rail-count{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:10.5px;white-space:nowrap}
.drw-rail-tabs{display:flex;gap:2px;padding:2px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}
.drw-rail-tabs button{flex:1;height:24px;border:none;border-radius:6px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer}
.drw-rail-tabs button[aria-selected=true]{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);box-shadow:0 1px 2px rgba(0,0,0,.08);font-weight:600}
.drw-rail-colors{display:flex;gap:5px;align-items:center;padding:1px 2px}
.drw-rail-color{width:16px;height:16px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l2);background:var(--drw-tone);cursor:pointer;padding:0;opacity:.32;transition:opacity .12s,transform .12s}
.drw-rail-color[aria-pressed=true]{opacity:1;border-color:color-mix(in srgb,var(--drw-tone) 65%,var(--dsw-alias-border-l2))}
.drw-rail-color:hover{transform:scale(1.12)}
.drw-rail-list{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px;padding-right:2px}
.drw-rail-card{display:flex;flex-direction:column;gap:5px;padding:9px 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-base);cursor:pointer;text-align:left;transition:border-color .16s ease,box-shadow .16s ease,transform .16s cubic-bezier(.22,1,.36,1)}
.drw-rail-card:hover{border-color:color-mix(in srgb,var(--drw-tone) 55%,var(--dsw-alias-border-l2));box-shadow:0 4px 12px rgba(0,0,0,.08);transform:translateY(-1px)}
.drw-rail-quote{color:var(--dsw-alias-label-primary);font-size:11.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.drw-rail-note{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-rail-meta{display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary);font-size:10px;white-space:nowrap}
.drw-rail-color-label{margin-left:auto;display:inline-flex;align-items:center;gap:4px}
.drw-rail-color-label::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--drw-tone)}
.drw-rail-edit{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border:none;border-radius:5px;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0}
.drw-rail-edit:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.drw-rail-empty{padding:18px 10px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:11px}
html[data-drw-immersive] .drw-rail{display:none!important}
.drw-search{display:flex;align-items:center;gap:7px;height:34px;margin:0 0 10px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary)}
.drw-search input{flex:1;min-width:0;border:none;outline:none;background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px}
.drw-search input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.8}
.drw-search-clear{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border:none;border-radius:5px;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0}
.drw-search-clear:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-backup{display:flex;flex-direction:column;gap:8px;margin:0 0 12px;padding:12px 0;border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);background:transparent}
.drw-backup-meta{display:flex;align-items:baseline;gap:8px;min-width:0}
.drw-backup-meta strong{flex:none;font-size:12px;font-weight:650}
.drw-backup-meta span{color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.45}
.drw-backup-actions{display:flex;flex-wrap:wrap;gap:6px}
.drw-backup-actions button{display:inline-flex;align-items:center;gap:5px;height:27px;padding:0 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;cursor:pointer}
.drw-backup-actions button:hover:not(:disabled){border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2));color:var(--dsw-alias-brand-primary)}
.drw-backup-actions button:disabled{opacity:.55;cursor:default}
.drw-backup-notice{color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.45;padding:2px}
.drw-flash{animation:drw-flash 1.1s ease}
@keyframes drw-flash{0%,100%{box-shadow:0 0 0 0 transparent}30%{box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent)}}

/* selection toolbar */
.drw-actions{position:fixed;z-index:1000;pointer-events:auto;box-sizing:border-box;display:flex;align-items:center;gap:2px;height:${TOOLBAR_HEIGHT}px;padding:5px 7px;max-width:calc(100vw - 16px);border:.5px solid var(--dsw-alias-border-l2);border-radius:13px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 90%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:var(--dsw-alias-label-primary);box-shadow:0 8px 28px rgba(0,0,0,.2),0 1px 3px rgba(0,0,0,.12);font-size:12.5px;line-height:1.4;user-select:none;-webkit-user-select:none;animation:drw-pop-in .16s cubic-bezier(.22,1,.36,1)}
.drw-swatch{flex:none;width:25px;height:25px;border-radius:50%;border:2px solid var(--dsw-alias-bg-overlay);cursor:pointer;padding:0;position:relative;box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);transition:transform .14s cubic-bezier(.22,1,.36,1)}
.drw-swatch:hover{transform:scale(1.1)}
.drw-swatch[data-color=amber]{background:#f59e0b}
.drw-swatch[data-color=emerald]{background:#10b981}
.drw-swatch[data-color=sky]{background:#0ea5e9}
.drw-swatch[data-color=rose]{background:#f43f5e}
.drw-swatch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.drw-act{flex:none;display:inline-flex;align-items:center;gap:5px;height:31px;padding:0 9px;border:none;border-radius:8px;background:none;color:inherit;font:inherit;font-size:12.5px;white-space:nowrap;cursor:pointer}
.drw-act:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-act:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.drw-act-sep{flex:none;width:1px;height:20px;margin:0 3px;background:var(--dsw-alias-border-l2)}
.drw-toast{position:fixed;z-index:1001;pointer-events:none;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px 0 10px;border-radius:999px;font:inherit;font-size:12px;white-space:nowrap;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);border:.5px solid var(--dsw-alias-border-l2);box-shadow:0 4px 14px rgba(0,0,0,.22)}
.drw-toast[data-tone=error]{color:var(--dsw-alias-state-error-primary)}
.drw-toast svg{color:var(--dsw-alias-state-success-primary)}

/* note editor */
.drw-modal{position:fixed;inset:0;z-index:1002;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:rgba(0,0,0,.4);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.drw-dialog{box-sizing:border-box;width:100%;max-width:580px;max-height:calc(100vh - 32px);overflow:auto;display:flex;flex-direction:column;gap:13px;padding:20px;border:.5px solid var(--dsw-alias-border-l2);border-radius:16px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 92%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);color:var(--dsw-alias-label-primary);box-shadow:0 18px 52px rgba(0,0,0,.4);animation:drw-pop-in .18s cubic-bezier(.22,1,.36,1)}
.drw-dialog-title{display:flex;align-items:center;gap:8px;margin:0;font-size:16px;font-weight:650}.drw-dialog-title span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-dialog-quote{max-height:170px;overflow:auto;padding:11px 14px;border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);border-left:3px solid var(--drw-tone,#f59e0b);font-size:14px;line-height:1.65;color:var(--dsw-alias-label-secondary);white-space:pre-wrap}
.drw-dialog-quote-label{margin:2px 0 -2px;color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600;letter-spacing:.02em}
.drw-dialog-meta{color:var(--dsw-alias-label-secondary);font-size:12px;margin-top:-4px}
.drw-textarea{box-sizing:border-box;width:100%;min-height:130px;resize:vertical;padding:11px 14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:14.5px;line-height:1.65;outline:none}
.drw-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.drw-color-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.drw-color-row>span{color:var(--dsw-alias-label-secondary);font-size:11.5px}
.drw-color-choice{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;position:relative}
.drw-color-choice[data-color=amber]{background:#f59e0b}
.drw-color-choice[data-color=emerald]{background:#10b981}
.drw-color-choice[data-color=sky]{background:#0ea5e9}
.drw-color-choice[data-color=rose]{background:#f43f5e}
.drw-color-choice[aria-pressed=true]{border-color:var(--dsw-alias-label-primary);box-shadow:0 0 0 2px var(--dsw-alias-bg-layer-1) inset}
.drw-dialog-foot{display:flex;align-items:center;justify-content:flex-end;gap:7px;margin-top:1px}
.drw-btn{height:30px;padding:0 13px;display:inline-flex;align-items:center;justify-content:center;gap:5px;border-radius:9px;border:.5px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;font-weight:500;cursor:pointer}
.drw-btn:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 11%,transparent)}
.drw-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.drw-btn-primary{border-color:var(--dsw-alias-label-primary);background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base)}
.drw-btn-primary:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 88%,var(--dsw-alias-bg-base))}
.drw-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,transparent)}
.drw-btn:disabled{opacity:.45;cursor:default}
.drw-suggest{display:flex;flex-direction:column;gap:6px;padding:9px 10px;border-radius:11px;border:.5px dashed color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,transparent)}
.drw-suggest-title{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.drw-suggest-row{display:flex;align-items:flex-start;gap:8px;font-size:11.5px;line-height:1.45}
.drw-suggest-row p{flex:1;min-width:0;margin:0;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-suggest-row b{display:block;color:var(--dsw-alias-label-primary);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}
.drw-suggest-row button{flex:none}
.drw-empty-suggest{font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.drw-hidden{display:none!important}
@media (max-width:340px){.drw-grid{grid-template-columns:1fr}.drw-stats{grid-template-columns:1fr 1fr}}
@media (max-width:430px){
  .drw-mode-label{display:none}
  .drw-toolbar-name{display:none}
  .drw-toolbar{padding-left:4px}
  .drw-actions{gap:1px;padding:5px 5px}
  .drw-act{padding:0 7px}
}
.drw-hl:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}

/* Reader skins: local alias tokens only, so every existing control follows. */
[data-rightbar-col]:has([data-drw-skin=paper]),[data-drw-skin=paper]{--dsw-alias-bg-base:#faf6ee;--dsw-alias-bg-layer-1:#fffdf8;--dsw-alias-bg-layer-2:#f4ede0;--dsw-alias-bg-overlay:#fffdf8;--dsw-alias-label-primary:#2f2a22;--dsw-alias-label-secondary:#7b6f5e;--dsw-alias-border-l1:#ece3d4;--dsw-alias-border-l2:#d9cbb6;--dsw-alias-brand-primary:#b45309;--dsw-alias-state-error-primary:#b91c1c;--dsw-alias-state-success-primary:#047857;--dsw-alias-state-warn-primary:#b45309;color-scheme:light}
[data-rightbar-col]:has([data-drw-skin=sepia]),[data-drw-skin=sepia]{--dsw-alias-bg-base:#f3e8d3;--dsw-alias-bg-layer-1:#fbf4e4;--dsw-alias-bg-layer-2:#ecdfc6;--dsw-alias-bg-overlay:#fbf4e4;--dsw-alias-label-primary:#3a2f22;--dsw-alias-label-secondary:#5c4d3c;--dsw-alias-border-l1:#e3d4bb;--dsw-alias-border-l2:#cdb996;--dsw-alias-brand-primary:#92400e;--dsw-alias-state-error-primary:#9f1239;--dsw-alias-state-success-primary:#3f6212;--dsw-alias-state-warn-primary:#92400e;color-scheme:light}
[data-rightbar-col]:has([data-drw-skin=ink]),[data-drw-skin=ink]{--dsw-alias-bg-base:#141416;--dsw-alias-bg-layer-1:#1d1d21;--dsw-alias-bg-layer-2:#26262b;--dsw-alias-bg-overlay:#26262b;--dsw-alias-label-primary:#ece7df;--dsw-alias-label-secondary:#a49b8e;--dsw-alias-border-l1:#2f2f35;--dsw-alias-border-l2:#414148;--dsw-alias-brand-primary:#f59e0b;--dsw-alias-state-error-primary:#fb7185;--dsw-alias-state-success-primary:#34d399;--dsw-alias-state-warn-primary:#fbbf24;color-scheme:dark}
.drw-skin-wrap{position:relative;flex:none}
.drw-skin-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:30;min-width:150px;display:flex;flex-direction:column;gap:2px;padding:5px;border:.5px solid var(--dsw-alias-border-l2);border-radius:11px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 90%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 10px 28px rgba(0,0,0,.22);animation:drw-pop-in .15s cubic-bezier(.22,1,.36,1)}
.drw-skin-option{display:flex;align-items:center;gap:8px;height:30px;padding:0 9px;border:none;border-radius:7px;background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer;white-space:nowrap}
.drw-skin-option:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent)}
.drw-skin-option[aria-checked=true]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary)}
.drw-skin-dot{width:13px;height:13px;border-radius:50%;flex:none;border:.5px solid color-mix(in srgb,var(--dsw-alias-label-primary) 20%,transparent)}
.drw-skin-dot[data-skin=auto]{background:linear-gradient(135deg,#fff 50%,#222 50%)}
.drw-skin-dot[data-skin=paper]{background:#faf6ee}
.drw-skin-dot[data-skin=sepia]{background:#f3e8d3}
.drw-skin-dot[data-skin=ink]{background:#141416}

/*
 * Reader-left layout. DSH's frame is sidebar | center | rightbar; while one of
 * this plugin's panes is visible in the rightbar, put the reader on the center
 * track and the conversation on the rightbar track. Only the column assignment
 * and the panel width change; the frame's native drag still resizes the split.
 * Narrows windows never receive the attribute (see applyLayoutAttribute).
 */
html[data-drw-layout=left]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] :is([data-drw-reader],[data-drw-picker])):not([data-rightbar-collapsed]) > div:has(+ [data-rightbar-col]){grid-column:3!important;min-width:0!important;overflow:hidden!important}
html[data-drw-layout=left]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] :is([data-drw-reader],[data-drw-picker])):not([data-rightbar-collapsed]) > [data-rightbar-col]{grid-column:2!important}
html[data-drw-layout=left]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] :is([data-drw-reader],[data-drw-picker])):not([data-rightbar-collapsed]) [data-rightbar-col] [data-sidebar-right-panel=push]{width:100%!important}
/* DSH's own fullscreen button sizes the panel to 100vw but anchors it to the
   right edge of its column. In the reader-left swap that column is no longer
   the frame edge, so 100vw overflows off the left side. Re-anchor the native
   fullscreen panel to the viewport's right edge. */
html[data-drw-layout=left]:not([data-drw-immersive]) [data-rightbar-col] [data-sidebar-right-panel=fullscreen]{position:fixed!important;top:var(--dsh-frame-chrome-top,0px)!important;right:0!important;bottom:0!important;left:auto!important;width:100vw!important;max-width:100vw!important}
html[data-drw-solo]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] [data-drw-reader]):not([data-rightbar-collapsed]) > div:has(+ [data-rightbar-col]){display:none!important}
html[data-drw-solo]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] [data-drw-reader]):not([data-rightbar-collapsed]) > [data-rightbar-col]{grid-column:2/-1!important;width:100%!important;max-width:none!important;min-width:0!important}
html[data-drw-solo]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] [data-drw-reader]):not([data-rightbar-collapsed]) [data-rightbar-col] [data-sidebar-right-panel=push]{width:100%!important;max-width:none!important}
@media (max-width:430px){.drw-top .drw-spoiler-label{display:none}.drw-top{gap:2px}}

/* Immersive reading: full-page reader with an optional resizable chat split. */
html[data-drw-immersive]{--drw-imm-chat-width:460px;--dsh-windows-titlebar-height:0px;--dsh-frame-top-clearance:0px}
html[data-drw-immersive] [data-drw-imm-frame]{padding-top:0!important;background:var(--dsw-alias-bg-base);overflow:hidden}
html[data-drw-immersive] [data-drw-imm-sidebar],
html[data-drw-immersive] [data-drw-imm-bottom]{display:none!important}
html[data-drw-immersive] [data-drw-imm-pane]{grid-column:1/-1!important;overflow:visible!important}
html[data-drw-immersive] [data-drw-imm-pane] [data-sidebar-right-panel=push]{position:fixed!important;top:0!important;bottom:0!important;left:0!important;right:0!important;width:auto!important}
html[data-drw-immersive][data-drw-imm-chat=open] [data-drw-imm-pane] [data-sidebar-right-panel=push]{right:var(--drw-imm-chat-width,460px)!important}
html[data-drw-immersive] [data-drw-imm-chat]{display:none!important}
html[data-drw-immersive][data-drw-imm-chat=open] [data-drw-imm-chat]{display:flex!important;position:fixed;top:0;right:0;bottom:0;width:var(--drw-imm-chat-width,460px);z-index:1004;min-width:0;overflow:hidden;background:var(--dsw-alias-bg-base);border-left:.5px solid var(--dsw-alias-border-l2)}
html[data-drw-immersive] [data-drw-imm-pane] [data-dockkit-strip]{display:none!important}
html[data-drw-immersive] [data-drw-imm-pane] [data-dockkit-host=dock]{transform:none!important;visibility:visible!important}
html[data-drw-immersive] .drw-imm-top-zone{position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:1010;width:auto;min-width:min(440px,88vw);padding:0 16px;height:40px;display:flex;align-items:flex-start;justify-content:center;pointer-events:auto}
html:not([data-drw-immersive]) .drw-imm-top-zone{display:none!important}
.drw-imm-top-pill{display:inline-flex;align-items:center;gap:2px;padding:4px;border-radius:999px;border:.5px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-bg-base) 82%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 8px 28px rgba(0,0,0,.22);opacity:0;transform:translateY(-10px);transition:opacity .22s cubic-bezier(.22,1,.36,1),transform .22s cubic-bezier(.22,1,.36,1)}
.drw-imm-top-zone:hover .drw-imm-top-pill,.drw-imm-top-zone:focus-within .drw-imm-top-pill{opacity:1;transform:translateY(10px)}
.drw-imm-top-pill button{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 10px;border:none;border-radius:999px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;font-weight:500;cursor:pointer;white-space:nowrap}
.drw-imm-top-pill button:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-imm-top-pill button[data-tone=danger]:hover{color:var(--dsw-alias-state-error-primary)}
html[data-drw-immersive] .drw-viewer .drw-toolbar{display:none!important}
html[data-drw-immersive] .drw-viewer .drw-pager{display:none!important}
html[data-drw-immersive] [data-side],
html[data-drw-immersive] [data-shell-leading]{display:none!important}
html[data-drw-immersive] .drw-viewer{background:var(--dsw-alias-bg-base)}
.drw-immersive-exit{display:none}
html[data-drw-immersive] .drw-immersive-exit{display:inline-flex;position:fixed;top:12px;right:12px;z-index:1005;align-items:center;gap:5px;height:30px;padding:0 11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 88%,transparent);backdrop-filter:blur(10px);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.18);opacity:.7;transition:opacity .15s}
html[data-drw-immersive] .drw-immersive-exit:hover{opacity:1;color:var(--dsw-alias-label-primary)}
.drw-immersive-chat{display:none}
html[data-drw-immersive] .drw-immersive-chat{display:inline-flex;position:fixed;top:12px;right:136px;z-index:1005;align-items:center;gap:5px;height:30px;padding:0 11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 88%,transparent);backdrop-filter:blur(10px);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.18);opacity:.7;transition:opacity .15s}
html[data-drw-immersive] .drw-immersive-chat:hover{opacity:1;color:var(--dsw-alias-label-primary)}
html[data-drw-immersive] .drw-immersive-chat[data-open=true]{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2))}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-exit{right:calc(var(--drw-imm-chat-width,460px) + 12px)}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-chat{right:calc(var(--drw-imm-chat-width,460px) + 136px)}
.drw-immersive-splitter{display:none}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-splitter{display:block;position:fixed;top:0;bottom:0;right:var(--drw-imm-chat-width,460px);transform:translateX(5px);width:10px;z-index:1006;cursor:col-resize;touch-action:none}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-splitter::before{content:"";position:absolute;top:0;bottom:0;left:4px;width:1px;background:var(--dsw-alias-border-l2);opacity:.55;transition:opacity .15s}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-splitter:hover::before{opacity:1;background:var(--dsw-alias-brand-primary);width:2px;left:4px}
.drw-immersive-edge{display:none}
html[data-drw-immersive]:not([data-drw-imm-chat=open]) .drw-immersive-edge{display:block;position:fixed;top:50%;right:0;transform:translateY(-50%);width:6px;height:120px;z-index:1006;cursor:col-resize;touch-action:none;border-radius:99px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);opacity:.5;transition:opacity .15s,background .15s}
html[data-drw-immersive]:not([data-drw-imm-chat=open]) .drw-immersive-edge:hover{opacity:1;background:var(--dsw-alias-brand-primary)}

/* Four-lane reading workspace */
.drw-footer-action{box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:3px;width:100%;min-width:0;height:28px;padding:0 4px;border:none;background:none;border-radius:7px;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;text-align:center;cursor:pointer;white-space:nowrap;overflow:hidden}
.drw-footer-action svg{flex:none;width:14px;height:14px}
.drw-footer-action:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}
.drw-footer-action[data-wide=false]{justify-content:center;padding:0;width:28px;margin:0 auto}
[data-sidebar-collapsed=true] .drw-footer-action{display:none!important}
.drw-composer-below{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;margin:10px auto 0;padding:0 4px;max-width:100%}
.drw-composer-pill{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 11px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 62%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:var(--dsw-alias-label-secondary);font:12px/1 var(--drw-ui,-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif);cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease,border-color .15s ease,transform .12s ease}
.drw-composer-pill:hover{color:var(--dsw-alias-label-primary);border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 26%,transparent);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 82%,transparent)}
.drw-composer-pill:active{transform:scale(.96)}
.drw-composer-pill[aria-pressed=true]{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);font-weight:500}
.drw-composer-pill svg{flex:none;width:13px;height:13px}
.drw-launcher{max-width:560px}
.drw-launcher-hint{margin:-2px 0 2px;color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.55}
.drw-lane-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.drw-lane-card{display:flex;align-items:flex-start;gap:9px;min-width:0;padding:11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}
.drw-lane-card:hover:not(:disabled){border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 48%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-base))}
.drw-lane-card:disabled{opacity:.55;cursor:default}
.drw-lane-icon{flex:none;width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;border-radius:9px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent)}
.drw-lane-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.drw-lane-main strong{font-size:12.5px;font-weight:650}
.drw-lane-main span{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.45}
.drw-lane-state{flex:none;color:var(--dsw-alias-label-secondary);font-size:10.5px;white-space:nowrap;padding-top:2px}
@media (max-width:420px){.drw-lane-grid{grid-template-columns:1fr}}
.drw-lane-banner{display:flex;align-items:center;gap:8px;margin:0 10px 6px;padding:7px 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.4}
.drw-lane-banner-icon{flex:none;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;border-radius:7px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.drw-lane-banner-text{flex:1;min-width:0;display:flex;align-items:baseline;gap:7px;overflow:hidden}
.drw-lane-banner-text strong{flex:none;font-size:12px;font-weight:650}
.drw-lane-banner-text span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:11px}
.drw-lane-banner-chip{flex:none;font-size:10px;color:var(--dsw-alias-label-secondary);border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;padding:1px 7px}
.drw-lane-banner button{flex:none;border:none;background:none;color:var(--dsw-alias-brand-primary);font:inherit;font-size:11px;cursor:pointer;padding:2px 4px;border-radius:5px}
.drw-lane-banner button:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-lane-chip{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 8px;border:.5px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l2));border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,transparent);color:var(--dsw-alias-brand-primary);font:inherit;font-size:11px;cursor:pointer;white-space:nowrap}
.drw-lane-chip:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 13%,transparent)}
.drw-lane-chip span:last-child{color:var(--dsw-alias-label-secondary);font-size:10px}

/* Editorial pass: warm book-grade typography, organic corners, and calm hierarchy. */
.drw-root{
  --drw-ink:#25241f;--drw-muted:#7d786b;--drw-accent:#4b5a44;--drw-stamp:#8b3a34;
  --drw-serif:"Source Han Serif SC","Noto Serif SC","Songti SC","STSong","SimSun",Georgia,serif;
  --drw-ui:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Segoe UI",sans-serif;
  position:relative;font-family:var(--drw-ui);color:var(--dsw-alias-label-primary);
}
.drw-root>*{position:relative;z-index:1}
body[data-ds-dark-theme] .drw-root,.drw-root[data-drw-skin=ink]{--drw-accent:#8fa184;--drw-muted:rgba(244,244,245,.58);--drw-stamp:#d48c84}
.drw-top{padding:10px 16px 0;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-top-tab{font-family:var(--drw-ui);font-size:13px;font-weight:500;letter-spacing:.02em;padding:7px 12px 9px;border-radius:8px 8px 0 0}
.drw-top-tab[aria-selected=true]::after{left:10px;right:10px;height:2px;border-radius:2px;background:var(--drw-accent)}
.drw-hero{padding:8px 2px 0}
.drw-hero h2{font-family:var(--drw-serif);font-size:26px;line-height:1.22;font-weight:600;letter-spacing:.02em;color:var(--dsw-alias-label-primary)}
.drw-hero p{font-size:12.5px;line-height:1.6;color:var(--drw-muted)}
.drw-section-title{font-family:var(--drw-ui);font-size:13px;font-weight:600;letter-spacing:.04em;color:var(--dsw-alias-label-primary)}
.drw-upload{border:1px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 2%,transparent);padding:18px 14px;gap:7px;transition:border-color .16s ease,background .16s ease}
.drw-upload-btn{height:auto;padding:4px 10px;border-radius:8px;border:none;background:color-mix(in srgb,var(--drw-accent) 12%,transparent);color:var(--drw-accent);font-size:12px;font-weight:500}
.drw-continue{padding:16px 18px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:14px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 90%,var(--drw-accent) 6%);box-shadow:0 4px 16px rgba(0,0,0,.07);transition:transform .2s cubic-bezier(.22,1,.36,1),box-shadow .2s ease,border-color .2s ease}
.drw-continue:hover{border-color:color-mix(in srgb,var(--drw-accent) 42%,transparent);transform:translateY(-2px);box-shadow:0 10px 26px rgba(0,0,0,.11)}
.drw-continue-name{font-family:var(--drw-serif);font-size:17px;font-weight:600;letter-spacing:.01em}
.drw-continue-meta{color:var(--drw-muted);font:11.5px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-cta{height:28px;padding:0 12px;border:none;border-radius:8px;background:color-mix(in srgb,var(--drw-accent) 12%,transparent);color:var(--drw-accent);font-size:12px;font-weight:500}
.drw-badge{width:34px;height:46px;border-radius:3px 7px 7px 3px;background:var(--drw-ink);color:var(--dsw-alias-bg-base);box-shadow:inset 3px 0 0 rgba(255,255,255,.12),0 2px 6px rgba(0,0,0,.14)}
.drw-badge[data-kind=epub]{--tone:var(--drw-accent)}
.drw-progress{height:3px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);overflow:hidden}
.drw-progress>span{border-radius:999px;background:var(--drw-accent)}
.drw-list{border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent);overflow:hidden}
.drw-row+.drw-row::before{left:12px;right:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-row-name{font-family:var(--drw-serif);font-size:15px;font-weight:600;letter-spacing:.01em}
.drw-row-meta{font:11.5px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums;color:var(--drw-muted)}
.drw-grid{gap:12px}
.drw-card{padding:14px 16px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 70%,transparent);transition:transform .18s cubic-bezier(.22,1,.36,1),border-color .18s ease,box-shadow .18s ease}
.drw-card:hover{background:var(--dsw-alias-bg-layer-1);border-color:color-mix(in srgb,var(--drw-accent) 36%,transparent);transform:translateY(-1px);box-shadow:0 6px 18px rgba(0,0,0,.08)}
.drw-card-title{font-family:var(--drw-serif);font-size:15px;font-weight:600;letter-spacing:.01em}
.drw-card-sub,.drw-card-foot{color:var(--drw-muted);font-size:11px;font-family:var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;border:none}
.drw-stat{padding:10px 12px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent)}
.drw-stat:first-child{border-left:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);padding-left:12px}
.drw-stat b{font-family:var(--drw-serif);font-size:22px;font-weight:600;font-variant-numeric:tabular-nums}
.drw-stat span{color:var(--drw-muted);font-size:11px}
.drw-chip{height:26px;padding:0 10px;border:1px solid transparent;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--drw-muted);font-size:11.5px;transition:all .16s ease}
.drw-chip:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-chip[aria-pressed=true]{color:var(--drw-accent);border-color:color-mix(in srgb,var(--drw-accent) 35%,transparent);background:color-mix(in srgb,var(--drw-accent) 11%,transparent)}
.drw-search{height:34px;padding:0 11px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 65%,transparent)}
.drw-search input{font-size:12px}
.drw-backup{padding:12px 14px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent)}
.drw-backup-meta strong{font-family:var(--drw-ui);font-size:13px;font-weight:600}
.drw-backup-actions button{height:28px;padding:0 10px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 70%,transparent);font-size:11.5px;transition:all .15s ease}
.drw-backup-actions button:hover:not(:disabled){border-color:color-mix(in srgb,var(--drw-accent) 45%,transparent);color:var(--drw-accent)}
.drw-empty{border:1px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);border-radius:12px}
.drw-spoiler-btn{border-radius:8px}

/* The shelf: a book page, then rows, then index cards. */
.drw-shelf{display:flex;flex-direction:column;gap:15px;container-type:inline-size}
.drw-shelf-hero{display:flex;flex-direction:column;gap:0;padding:4px 2px 0}
.drw-shelf-note-wrap{display:flex;flex-direction:column;width:100%;order:3;margin-top:12px}
.drw-shelf-note-label{display:none}
.drw-shelf-kicker{display:flex;align-items:center;gap:11px;margin-bottom:3px}
.drw-shelf-mini-cover{display:block;flex:none;width:34px;height:48px;padding:0;border:none;background:none;cursor:pointer}
.drw-shelf-mini-cover .drw-shelf-cover{box-shadow:inset 2px 0 0 rgba(255,255,255,.12),0 3px 8px rgba(0,0,0,.18)}
.drw-shelf-cover-wrap{position:relative;display:block;flex:0 0 132px;width:132px;height:190px;padding:0;border:none;background:none;cursor:pointer;text-align:left;box-sizing:border-box}
.drw-shelf-cover{position:relative;display:flex;flex-direction:column;width:100%;height:100%;padding:16px 14px 14px 18px;background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#465e50;color:#f3efe6;box-shadow:inset 4px 0 6px rgba(0,0,0,.16),0 4px 14px rgba(0,0,0,.16);border-radius:3px 8px 8px 3px;overflow:hidden;box-sizing:border-box}
.drw-shelf-cover.has-image{padding:0;background:#1d1f24}
.drw-shelf-cover.has-image::before{display:none}
.drw-shelf-cover-img{display:block;width:100%;height:100%;object-fit:cover;border-radius:inherit}
.drw-shelf-cover[data-palette="1"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#586e7d}
.drw-shelf-cover[data-palette="2"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#a2624c}
.drw-shelf-cover[data-palette="3"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#66546b}
.drw-shelf-cover[data-palette="4"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#b9a47e}
.drw-shelf-cover[data-palette="5"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#436063}
.drw-shelf-cover::before{content:"";position:absolute;left:9px;top:0;bottom:0;border-left:1px solid rgba(255,255,255,.16)}
.drw-shelf-cover-kicker{display:none}
.drw-shelf-cover-title{margin:auto 0;text-align:center;font:19px/1.35 var(--drw-serif);font-weight:500;letter-spacing:.04em;color:#f7f4ec;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.drw-shelf-cover[data-palette="4"] .drw-shelf-cover-title{color:#262118}
.drw-shelf-cover-sub{display:none}
.drw-shelf-cover.is-small{width:34px;height:48px;padding:4px 4px 4px 5px;flex:none;border-radius:2px 5px 5px 2px}
.drw-shelf-cover.is-small .drw-shelf-cover-title{margin:auto 0;font-size:7.5px;line-height:1.3;letter-spacing:0}
.drw-shelf-cover.is-small::before{left:3px}
.drw-shelf-sec-label{font:16px/1.3 var(--drw-ui);font-weight:600;color:var(--dsw-alias-label-primary);margin-bottom:16px}
.drw-shelf-stage{display:flex;align-items:flex-start;gap:28px}
.drw-shelf-copy{min-width:0;flex:1;padding-top:2px}
.drw-shelf-title{margin:0;font:26px/1.25 var(--drw-serif);font-weight:600;color:var(--dsw-alias-label-primary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.drw-shelf-byline{margin:5px 0 0;color:var(--drw-muted);font:12.5px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-shelf-quote{margin:12px 0 0;padding:0;max-width:540px;font:14.5px/1.7 var(--drw-ui);color:var(--dsw-alias-label-primary);opacity:.9;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.drw-shelf-prow{display:flex;align-items:center;gap:12px;margin:16px 0 18px;max-width:460px}
.drw-shelf-progress{flex:1;height:4px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);position:relative;overflow:hidden}
.drw-shelf-progress i{display:block;height:4px;border-radius:999px;background:var(--dsw-alias-label-primary)}
.drw-shelf-pct{font:12px/1 var(--drw-ui);color:var(--drw-muted);font-variant-numeric:tabular-nums}
.drw-shelf-actions{display:flex;align-items:center;gap:18px;margin-top:0}
.drw-shelf-primary{height:34px;padding:0 20px;border:none;border-radius:999px;background:#1c1917;color:#f7f5f0;font:13px/1 var(--drw-ui);font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:opacity .15s ease,transform .12s ease}
body[data-ds-dark-theme] .drw-shelf-primary,[data-drw-skin=ink] .drw-shelf-primary{background:#eceae4;color:#18181b}
.drw-shelf-primary:hover{opacity:.88}
.drw-shelf-primary:active{transform:scale(.97)}
.drw-shelf-link{border:none;background:none;padding:4px 2px;color:var(--dsw-alias-label-primary);font:13px/1 var(--drw-ui);opacity:.82;cursor:pointer;transition:opacity .15s ease}
.drw-shelf-link:hover{opacity:1;text-decoration:underline;text-underline-offset:4px}
.drw-shelf-note-card{flex:none;order:3;margin-top:0;box-sizing:border-box;position:relative;display:flex;flex-direction:column;gap:8px;width:100%;padding:18px 20px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 11%,transparent);border-radius:16px;background:linear-gradient(145deg,color-mix(in srgb,var(--dsw-alias-bg-layer-1) 58%,transparent),color-mix(in srgb,var(--drw-accent) 7%,transparent));backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 12px 32px rgba(0,0,0,.14),inset 0 1px 0 rgba(255,255,255,.10);color:inherit;font:inherit;text-align:left;cursor:pointer;transition:border-color .2s ease,transform .2s cubic-bezier(.22,1,.36,1),box-shadow .2s ease}
.drw-shelf-note-card:hover{border-color:color-mix(in srgb,var(--drw-accent) 38%,transparent);transform:translateY(-2px);box-shadow:0 16px 38px rgba(0,0,0,.20),inset 0 1px 0 rgba(255,255,255,.14)}
.drw-shelf-note-card .drw-shelf-tape{display:none}
.drw-index-card-head{display:flex;justify-content:space-between;align-items:center;gap:10px;color:var(--drw-muted);font:11.5px/1.3 var(--drw-ui)}
.drw-shelf-note-quote{margin-top:2px;color:var(--dsw-alias-label-primary);font:14.5px/1.72 var(--drw-serif);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.drw-shelf-note-body{color:var(--drw-muted);font:12.5px/1.68 var(--drw-ui);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.drw-shelf-note-meta{margin-top:4px;padding-top:0;border-top:none;color:var(--drw-accent);font:12px/1 var(--drw-ui);font-weight:500}
.drw-shelf-note-empty{flex:none;order:3;margin-top:0;box-sizing:border-box;padding:4px 0 4px 18px;border:none;border-left:2px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);border-radius:0;color:var(--drw-muted);display:flex;flex-direction:column;gap:4px}
.drw-shelf-note-empty span:first-child{font:14px var(--drw-serif);color:var(--dsw-alias-label-primary)}
.drw-shelf-note-empty span:last-child{font-size:11.5px}
.drw-shelf-stats{display:flex;gap:20px;padding:12px 0;border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);border-bottom:none;color:var(--drw-muted);font:12px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-shelf-section{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:14px 0 4px}
.drw-shelf-section h3{margin:0;font:16px var(--drw-ui);letter-spacing:.01em;color:var(--dsw-alias-label-primary);font-weight:600}
.drw-shelf-section span{color:var(--drw-muted);font:12px var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-shelf-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:26px 28px;border:none;border-radius:0;background:transparent;overflow:visible;padding:6px 0 8px}
.drw-shelf-list[data-view=spine]{display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;padding:24px 24px 16px;border-radius:16px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);box-shadow:inset 0 -10px 0 color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent),inset 0 -11px 0 color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent)}
.drw-spine-item{position:relative;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:14px 4px 12px;border-radius:4px 4px 2px 2px;background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#465e50;color:#f3efe6;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.22);transition:transform .22s cubic-bezier(.22,1,.36,1),box-shadow .22s ease;box-sizing:border-box}
.drw-spine-item[data-palette="1"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#586e7d}
.drw-spine-item[data-palette="2"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#a2624c}
.drw-spine-item[data-palette="3"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#66546b}
.drw-spine-item[data-palette="4"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#8c7d61}
.drw-spine-item[data-palette="5"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#436063}
.drw-spine-item:hover{transform:translateY(-10px) rotate(-2deg);box-shadow:0 14px 28px rgba(0,0,0,.32);z-index:4}
.drw-spine-title{writing-mode:vertical-rl;text-orientation:mixed;font:13.5px/1.2 var(--drw-serif);font-weight:500;letter-spacing:.08em;overflow:hidden;max-height:118px;text-overflow:ellipsis;white-space:nowrap}
.drw-spine-pct{font:9.5px/1 var(--drw-ui);opacity:.72;font-variant-numeric:tabular-nums}
.drw-spine-pop{position:absolute;left:calc(100% + 12px);top:50%;transform:translateY(-50%) scale(.94);width:104px;height:148px;border-radius:6px;overflow:hidden;opacity:0;pointer-events:none;box-shadow:0 12px 28px rgba(0,0,0,.36);border:1px solid rgba(255,255,255,.16);transition:opacity .18s ease,transform .18s cubic-bezier(.22,1,.36,1);z-index:10}
.drw-spine-pop img{display:block;width:100%;height:100%;object-fit:cover}
.drw-spine-item:hover .drw-spine-pop{opacity:1;transform:translateY(-50%) scale(1)}
.drw-spine-add{flex:none;width:42px;height:166px;display:flex;align-items:center;justify-content:center;writing-mode:vertical-rl;border:1px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);border-radius:6px;background:transparent;color:var(--drw-muted);font:12px var(--drw-ui);letter-spacing:.08em;cursor:pointer;transition:border-color .16s ease,color .16s ease}
.drw-spine-add:hover{border-color:var(--dsw-alias-label-primary);color:var(--dsw-alias-label-primary)}
.drw-shelf-list[data-view=list]{display:flex;flex-direction:column;gap:0}
.drw-shelf-row{position:relative;display:flex;flex-direction:column;gap:9px;align-items:stretch;padding:0;border:none;background:transparent;cursor:pointer;outline:none;text-align:left}
.drw-shelf-list[data-view=list] .drw-shelf-row{display:grid;grid-template-columns:38px minmax(0,1fr) 24px;gap:14px;align-items:center;padding:11px 6px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-shelf-list[data-view=list] .drw-shelf-row .drw-shelf-cover.is-small{width:38px;height:54px;padding:4px 4px 4px 5px;border-radius:2px 5px 5px 2px;box-shadow:0 2px 6px rgba(0,0,0,.14)}
.drw-shelf-list[data-view=list] .drw-shelf-row .drw-shelf-cover.is-small::before{left:3px}
.drw-shelf-list[data-view=list] .drw-shelf-row .drw-shelf-cover.is-small .drw-shelf-cover-title{font-size:7.5px}
.drw-shelf-row:hover,.drw-shelf-row:focus-visible{background:transparent}
.drw-shelf-row .drw-shelf-cover.is-small{width:100%;height:auto;aspect-ratio:132/188;padding:14px 12px 14px 16px;border-radius:3px 8px 8px 3px;box-shadow:inset 4px 0 6px rgba(0,0,0,.16),0 4px 14px rgba(0,0,0,.16);transition:transform .2s cubic-bezier(.22,1,.36,1),box-shadow .2s ease}
.drw-shelf-row:hover .drw-shelf-cover.is-small{transform:translateY(-3px);box-shadow:inset 4px 0 6px rgba(0,0,0,.16),0 10px 22px rgba(0,0,0,.22)}
.drw-shelf-row .drw-shelf-cover.is-small::before{left:8px}
.drw-shelf-row .drw-shelf-cover.is-small .drw-shelf-cover-title{margin:auto 0;font-size:17px;line-height:1.35}
.drw-shelf-row-main{display:flex;flex-direction:column;gap:2px;min-width:0;text-align:center}
.drw-shelf-list[data-view=list] .drw-shelf-row-main{text-align:left;gap:4px}
.drw-shelf-row-title{font:13.5px/1.35 var(--drw-ui);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-shelf-row-meta{color:var(--drw-muted);font:11.5px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-shelf-row-progress{display:none}
.drw-shelf-list[data-view=list] .drw-shelf-row-progress{display:block;width:120px;height:2px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);overflow:hidden}
.drw-shelf-row-progress i{display:block;height:2px;border-radius:999px;background:var(--dsw-alias-label-primary)}
.drw-shelf-row-quote{display:none}
.drw-shelf-row-del{position:absolute;top:6px;right:6px;z-index:2;opacity:0;background:color-mix(in srgb,var(--dsw-alias-bg-base) 82%,transparent);backdrop-filter:blur(8px);border-radius:999px;transition:opacity .15s ease}
.drw-shelf-row:hover .drw-shelf-row-del,.drw-shelf-row:focus-within .drw-shelf-row-del{opacity:1}
.drw-shelf-cards{display:flex;flex-direction:column;gap:0;max-width:none}
.drw-index-card{display:grid;grid-template-columns:108px minmax(0,1fr);gap:16px;align-items:start;min-width:0;padding:15px 6px;border:none;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);border-radius:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;box-shadow:none;transition:background .15s ease}
.drw-index-card:last-child{border-bottom:none}
.drw-index-card:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent)}
.drw-index-card-head{display:flex;align-items:center;gap:8px;padding-top:2px;color:var(--drw-muted);font:12.5px/1.4 var(--drw-ui)}
.drw-tone-bar{display:inline-block;width:3px;height:14px;border-radius:99px;flex:none;background:#748c78}
.drw-tone-bar[data-color=emerald]{background:#628b74}
.drw-tone-bar[data-color=sky]{background:#66859b}
.drw-tone-bar[data-color=rose]{background:#9e6b6b}
.drw-index-card-ch{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-index-card-main{display:flex;flex-direction:column;gap:4px;min-width:0}
.drw-index-card-quote{color:var(--dsw-alias-label-primary);font:14.5px/1.65 var(--drw-ui);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-index-card-note{color:var(--drw-muted);font:12.5px/1.55 var(--drw-ui);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-index-card-book{color:var(--drw-muted);font:11.5px/1.3 var(--drw-ui);opacity:.78;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-shelf-import-row{display:flex;justify-content:flex-start;padding:2px}
.drw-shelf-import{border:none;background:none;padding:2px 0;color:var(--drw-accent);font:11px var(--drw-ui);letter-spacing:.04em;cursor:pointer;border-bottom:1px solid color-mix(in srgb,var(--drw-accent) 55%,transparent)}
.drw-shelf-empty{display:flex;flex-direction:column;gap:8px;padding:18px 4px 22px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 15%,transparent)}
.drw-shelf-empty p{margin:0;color:var(--drw-muted);font-size:11.5px}
@container (max-width:1000px){.drw-shelf-hero{grid-template-columns:196px minmax(0,1fr)}.drw-shelf-note-card,.drw-shelf-note-empty{grid-column:1/-1;grid-row:2;margin-top:3px}}
@container (max-width:560px){.drw-shelf-hero{grid-template-columns:112px minmax(0,1fr);gap:15px}.drw-shelf-cover-wrap{width:108px;height:154px}.drw-shelf-cover-title{font-size:20px;margin-top:20px}.drw-shelf-title{font-size:26px}.drw-shelf-list{grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:18px 14px}.drw-shelf-note-card{transform:none}.drw-full-shelf .drw-shelf-hero{grid-template-columns:112px minmax(0,1fr)}.drw-full-shelf .drw-shelf-cover-wrap{width:108px;height:154px}.drw-full-shelf .drw-shelf-title{font-size:30px}}

/* Full-workspace shelf: clean Apple Books / Readest two-column reading room. */
.drw-full-shelf{position:fixed;inset:0;z-index:2000;overflow:hidden;background-color:#0f1218;background-image:linear-gradient(var(--dsw-alias-bg-base,#0f1218),var(--dsw-alias-bg-base,#0f1218));opacity:1}
body:has(.drw-full-shelf) #root>div>div:not(:has(.drw-full-shelf)),body:has(.drw-full-shelf) aside:not(:has(.drw-full-shelf)):not(.drw-shelf-rail),body:has(.drw-full-shelf) main:not(:has(.drw-full-shelf)),body:has(.drw-full-shelf) [data-drw-reader]{opacity:0!important;pointer-events:none!important}
.drw-full-shelf .drw-root{height:100vh;min-height:100vh;background-color:#0f1218;background-image:linear-gradient(var(--dsw-alias-bg-base,#0f1218),var(--dsw-alias-bg-base,#0f1218))}
.drw-shelf-shell{display:grid;grid-template-columns:210px minmax(0,1fr);height:100vh;min-height:0}
.drw-shelf-rail{display:flex;flex-direction:column;min-height:0;padding:52px 14px 20px;background-color:#141820;background-image:linear-gradient(var(--dsw-alias-bg-layer-1,#141820),var(--dsw-alias-bg-layer-1,#141820));border-right:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);box-sizing:border-box}
.drw-shelf-brand{padding:0 12px 22px;font:22px/1.2 var(--drw-serif);font-weight:600;letter-spacing:.03em;color:var(--dsw-alias-label-primary)}
.drw-shelf-nav{display:flex;flex-direction:column;gap:4px}
.drw-shelf-nav button{display:flex;align-items:center;gap:10px;height:38px;padding:0 12px;border:none;border-radius:10px;background:none;color:var(--dsw-alias-label-secondary);font:13.5px var(--drw-ui);text-align:left;cursor:pointer;transition:background .14s ease,color .14s ease}
.drw-shelf-nav button:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}
.drw-shelf-nav button.is-active{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);font-weight:600}
.drw-shelf-rail-foot{margin-top:auto;display:flex;flex-direction:column;gap:10px;padding:12px 4px 0}
.drw-shelf-rail-import{height:36px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);font:13px var(--drw-ui);font-weight:500;cursor:pointer;transition:background .15s ease}
.drw-shelf-rail-import:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.drw-shelf-rail-stat{display:flex;align-items:center;justify-content:center;gap:10px;font:11.5px var(--drw-ui);color:var(--drw-muted);font-variant-numeric:tabular-nums}
.drw-shelf-main{display:flex;flex-direction:column;min-width:0;min-height:0}
.drw-full-shelf .drw-scroll{flex:1;min-height:0;overflow:auto}
.drw-shelf-top{flex:none;display:flex;align-items:center;gap:16px;width:100%;margin:0;padding:48px 36px 12px;border-bottom:none;box-sizing:border-box}
.drw-shelf-top .drw-search{width:min(380px,100%);margin:0 auto;height:36px;border-radius:999px;padding:0 14px}
.drw-shelf-top .drw-search input{font-size:12.5px}
.drw-shelf-top-actions{display:flex;align-items:center;gap:10px;flex:none}
.drw-shelf-view-btn{flex:none;display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:8px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;font-weight:500;cursor:pointer;white-space:nowrap;transition:background .15s ease}
.drw-shelf-view-btn:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.is-full-shelf .drw-page-body{max-width:960px;width:100%;margin:0 auto;padding:16px 44px 56px;box-sizing:border-box;gap:28px}
.is-full-shelf .drw-shelf{gap:28px}
.is-full-shelf .drw-shelf-cover-wrap{width:132px;height:188px;flex:none}
.is-full-shelf .drw-shelf-cover-title{font-size:20px}
.is-full-shelf .drw-shelf-cards{max-width:none}
@media (max-width:760px){.drw-shelf-shell{grid-template-columns:1fr}.drw-shelf-rail{display:none}.drw-shelf-top{padding:14px 18px 8px}.is-full-shelf .drw-page-body{padding:14px 18px 40px}}

/* Motion & tactile polish (Foliate / Readest / Obsidian inspired) */
@keyframes drw-slide-right{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}
@keyframes drw-pop-in{from{opacity:0;transform:translateY(6px) scale(.96)}to{opacity:1;transform:none}}
@keyframes drw-fade-up{from{transform:translateY(8px)}to{transform:none}}
.drw-full-shelf{animation:drw-fade-up .18s cubic-bezier(.22,1,.36,1)}
.drw-shelf-cover-wrap{transition:transform .24s cubic-bezier(.22,1,.36,1)}
.drw-shelf-cover-wrap:hover{transform:translateY(-4px)}
.drw-shelf-note-card{transition:border-color .2s ease,transform .2s cubic-bezier(.22,1,.36,1)}
.drw-shelf-note-card:hover{border-left-color:var(--drw-accent);transform:translateX(3px);box-shadow:none}
.drw-shelf-row{transition:background .15s ease}
.drw-viewer ::-webkit-scrollbar,.drw-root ::-webkit-scrollbar,.drw-full-shelf ::-webkit-scrollbar{width:6px;height:6px}
.drw-viewer ::-webkit-scrollbar-track,.drw-root ::-webkit-scrollbar-track,.drw-full-shelf ::-webkit-scrollbar-track{background:transparent}
.drw-viewer ::-webkit-scrollbar-thumb,.drw-root ::-webkit-scrollbar-thumb,.drw-full-shelf ::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);border-radius:999px}
.drw-viewer ::-webkit-scrollbar-thumb:hover,.drw-root ::-webkit-scrollbar-thumb:hover,.drw-full-shelf ::-webkit-scrollbar-thumb:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 34%,transparent)}
@media (prefers-reduced-motion:reduce){.drw-toc,.drw-rail,.drw-note-panel,.drw-drawer,.drw-actions,.drw-dialog,.drw-skin-menu,.drw-full-shelf{animation:none!important}.drw-icon-btn,.drw-lanes button,.drw-rail-card,.drw-shelf-cover-wrap,.drw-shelf-note-card,.drw-index-card,.drw-imm-top-pill{transition:none!important}}

/* NetEase Cloud Music Mini Player & Multi-Playlist Popover */
.drw-music-pill-wrap{display:inline-flex;align-items:center;gap:2px;flex:none}
.drw-music-pill{display:inline-flex;align-items:center;gap:5px;height:24px;max-width:128px;padding:0 9px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-secondary);font:11.5px/1 var(--drw-ui);cursor:pointer;white-space:nowrap;transition:all .15s ease}
.drw-music-pill:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-music-pill.is-playing{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-music-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-music-quick{border:none;background:none;color:var(--dsw-alias-brand-primary);font-size:10px;width:20px;height:22px;padding:0;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.drw-music-quick:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent)}
.drw-music-popover{position:fixed;top:52px;right:18px;z-index:1020;width:316px;max-width:calc(100vw - 24px);padding:14px;border-radius:16px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 88%,#14161b);backdrop-filter:blur(20px) saturate(1.5);-webkit-backdrop-filter:blur(20px) saturate(1.5);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);box-shadow:0 20px 52px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.10);color:var(--dsw-alias-label-primary);animation:drw-pop-in .16s cubic-bezier(.22,1,.36,1);box-sizing:border-box}
.drw-music-pop-head{display:flex;align-items:center;justify-content:space-between;font-size:13px;margin-bottom:10px}
.drw-music-close{border:none;background:none;color:var(--dsw-alias-label-secondary);font-size:13px;cursor:pointer;width:24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center}
.drw-music-close:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);color:var(--dsw-alias-label-primary)}
.drw-music-qr{display:flex;flex-direction:column;align-items:center;gap:10px;padding:10px 0}
.drw-music-qr img{width:156px;height:156px;border-radius:12px;background:#fff;padding:6px}
.drw-music-qr-wait{width:156px;height:156px;border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary)}
.drw-music-qr p{margin:0;font-size:12px;color:var(--dsw-alias-label-secondary);text-align:center}
.drw-music-np{display:flex;align-items:center;gap:12px;padding-bottom:12px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-music-cov{width:48px;height:48px;border-radius:10px;object-fit:cover;flex:none;background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);display:flex;align-items:center;justify-content:center;font-size:18px}
.drw-music-meta{flex:1;min-width:0}
.drw-music-name{font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drw-music-artist{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drw-music-ctrls{display:flex;align-items:center;gap:6px;margin-top:8px}
.drw-music-ctrls button{border:none;background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary);width:26px;height:26px;border-radius:50%;cursor:pointer;font-size:11px;display:inline-flex;align-items:center;justify-content:center}
.drw-music-ctrls button.is-play{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-weight:700}
.drw-music-ctrls button.is-on{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent)}
.drw-music-err{margin-top:8px;padding:6px 8px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);color:var(--dsw-alias-state-error-primary);font-size:11.5px}
.drw-music-phead{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11.5px;color:var(--dsw-alias-label-secondary);margin:10px 0 6px}
.drw-music-back{border:none;background:none;color:var(--dsw-alias-brand-primary);font:inherit;cursor:pointer;padding:0;white-space:nowrap}
.drw-music-ptitle{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;color:var(--dsw-alias-label-primary);font-weight:500}
.drw-music-tidx{width:22px;text-align:center;flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.drw-music-plist{display:flex;flex-direction:column;gap:3px;max-height:220px;overflow:auto}
.drw-music-plitem{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;border:none;background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer;text-align:left;font:inherit;transition:background .14s ease}
.drw-music-plitem:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent)}
.drw-music-plitem.is-active{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.drw-music-plitem img,.drw-music-plph{width:34px;height:34px;border-radius:7px;flex:none;object-fit:cover;background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);display:flex;align-items:center;justify-content:center;font-size:12px}
.drw-music-plinfo{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.drw-music-plinfo strong{font-size:12.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drw-music-plinfo span{font-size:11px;color:var(--dsw-alias-label-secondary)}
.drw-music-foot{margin-top:10px;padding-top:10px;border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--dsw-alias-label-secondary)}
.drw-music-foot button{border:none;background:none;color:var(--dsw-alias-brand-primary);font:inherit;cursor:pointer;padding:0}
.drw-settings-btn{flex:none;height:26px;padding:0 8px;border:none;border-radius:6px;background:none;color:var(--dsw-alias-label-secondary);font:500 12px var(--drw-serif);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .16s ease,color .16s ease}
.drw-settings-btn:hover,.drw-settings-btn.is-active{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.drw-settings-btn.is-active{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-settings-pop{position:absolute;top:8px;right:12px;width:264px;z-index:26;border-radius:14px;padding:12px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 96%,#14161b);backdrop-filter:blur(20px) saturate(1.5);-webkit-backdrop-filter:blur(20px) saturate(1.5);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);box-shadow:0 20px 48px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.08);display:flex;flex-direction:column;gap:10px;color:var(--dsw-alias-label-primary)}
.drw-settings-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:28px;font-size:12px}
.drw-settings-label{color:var(--dsw-alias-label-secondary);flex:none}
.drw-settings-ctrl{display:inline-flex;align-items:center;gap:4px}
.drw-settings-pop .drw-font-select{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);border-radius:7px;padding:0 8px;height:26px}
.drw-settings-pop .drw-font-select select{max-width:120px;font-size:11.5px;color:var(--dsw-alias-label-primary)}
.drw-settings-act{width:100%;height:28px;border:none;border-radius:7px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.drw-settings-act:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 11%,transparent);color:var(--dsw-alias-label-primary)}
.drw-settings-act.is-active{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.drw-find-wrap{flex:none;display:inline-flex;align-items:center;border-radius:8px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);overflow:hidden;height:26px}
.drw-find-btn{display:inline-flex;align-items:center;gap:4px;height:100%;padding:0 8px;color:var(--dsw-alias-label-primary);text-decoration:none;font-size:11.5px;font-weight:500;white-space:nowrap;transition:background .15s ease}
.drw-find-btn:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-find-edit{border:none;border-left:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);background:none;color:var(--dsw-alias-label-secondary);height:100%;width:22px;padding:0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.drw-find-edit:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);color:var(--dsw-alias-label-primary)}
.drw-ai-box{margin-top:6px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent);font-size:12.5px;line-height:1.55;color:var(--dsw-alias-label-primary)}
.drw-dialog .drw-ai-box{font-size:13.5px;line-height:1.6;padding:10px 12px}
.drw-ai-badge{font-size:11.5px;color:var(--dsw-alias-brand-primary);margin-top:4px}
.drw-ai-links{margin-top:4px;display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.drw-ai-ob{font-size:10px;padding:1px 5px;border-radius:4px;background:color-mix(in srgb,#22c55e 16%,transparent);color:#4ade80;font-weight:600}
.drw-theme-wrap{display:flex;flex-direction:column;gap:10px;margin-bottom:18px}
.drw-theme-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.drw-theme-head-left{display:flex;align-items:center;gap:8px}
.drw-theme-btn{border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 42%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary);border-radius:999px;padding:5px 12px;font-size:12px;font-weight:600;cursor:pointer;transition:background .15s ease}
.drw-theme-btn:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 20%,transparent)}
.drw-theme-btn:disabled{opacity:.6;cursor:wait}
.drw-theme-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}
.drw-theme-card{display:flex;flex-direction:column;gap:8px;padding:13px 14px;border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-theme-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.drw-theme-title{font-size:14px;font-weight:700;color:var(--dsw-alias-label-primary)}
.drw-theme-count{flex:none;white-space:nowrap;font-size:11px;color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);padding:2px 8px;border-radius:999px}
.drw-theme-summary{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-primary)}
.drw-theme-evo{margin:0;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent);padding:6px 8px;border-radius:8px}
.drw-theme-items{display:flex;flex-direction:column;gap:6px;margin-top:2px}
.drw-theme-item{display:flex;flex-direction:column;gap:3px;text-align:left;padding:7px 9px;border-radius:8px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent);cursor:pointer}
.drw-theme-item:hover{border-color:var(--dsw-alias-brand-primary)}
.drw-theme-item-meta{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:11px;color:var(--dsw-alias-label-secondary)}
.drw-theme-role{margin-left:auto;font-size:10px;opacity:.85}
.drw-theme-item-quote{font-size:12px;color:var(--dsw-alias-label-primary);line-height:1.45}
.drw-theme-item-note{font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.4}
.drw-theme-more{align-self:flex-start;border:0;background:transparent;color:var(--dsw-alias-brand-primary);font-size:11.5px;cursor:pointer;padding:2px 0}
.drw-theme-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.drw-theme-seg{display:inline-flex;padding:2px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-theme-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11.5px;padding:4px 10px;border-radius:999px;cursor:pointer;transition:all .15s ease}
.drw-theme-seg button.is-active{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent);color:var(--dsw-alias-label-primary);font-weight:600}
.drw-graph-shell{display:flex;flex-direction:column;gap:8px;border-radius:14px;padding:10px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-graph-shell.is-fullscreen{position:fixed;inset:14px;z-index:999;background:rgba(10,15,28,.96);border:1px solid rgba(255,255,255,.16);box-shadow:0 24px 64px rgba(0,0,0,.6);backdrop-filter:blur(14px)}
.drw-graph-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.drw-graph-filters,.drw-graph-zoom{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.drw-graph-pill,.drw-graph-zoom button{border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-secondary);font-size:11.5px;padding:4px 9px;border-radius:999px;cursor:pointer;transition:all .15s ease}
.drw-graph-pill.is-active,.drw-graph-zoom button.is-active{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,transparent);color:var(--dsw-alias-label-primary);font-weight:600}
.drw-graph-search{position:relative;flex:1;min-width:170px;max-width:260px}
.drw-graph-search input{width:100%;box-sizing:border-box;padding:4px 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-primary);font-size:11.5px;outline:none}
.drw-graph-search input:focus{border-color:var(--dsw-alias-brand-primary)}
.drw-graph-drop{position:absolute;top:calc(100% + 4px);left:0;right:0;z-index:20;display:flex;flex-direction:column;gap:2px;padding:4px;border-radius:10px;background:rgba(15,23,42,.96);border:1px solid rgba(255,255,255,.16);box-shadow:0 12px 28px rgba(0,0,0,.45)}
.drw-graph-drop button{display:flex;align-items:center;gap:6px;text-align:left;border:0;background:transparent;color:#e2e8f0;padding:5px 7px;border-radius:6px;font-size:11.5px;cursor:pointer;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.drw-graph-drop button:hover{background:rgba(255,255,255,.1)}
.drw-graph-drop-kind{flex:none;font-size:10px;padding:1px 5px;border-radius:4px;background:rgba(167,139,250,.22);color:#ddd6fe}
.drw-graph-stage{position:relative;flex:1;min-width:0;height:520px;min-height:380px;border-radius:10px;overflow:hidden;background:#0d1117;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-graph-body{display:flex;gap:10px;align-items:stretch;min-height:0}
.drw-graph-shell.is-fullscreen .drw-graph-body{flex:1;min-height:0}
.drw-graph-shell.is-fullscreen .drw-graph-stage{height:auto}
.drw-graph-canvas{width:100%;height:100%;display:block}
.drw-graph-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12.5px;color:#8b949e;pointer-events:none;text-align:center;padding:0 24px}
.drw-graph-legend-min{position:absolute;left:12px;bottom:10px;display:flex;align-items:center;gap:12px;font-size:11px;color:#8b949e;pointer-events:none}
.drw-graph-legend-min span{display:inline-flex;align-items:center;gap:5px}
.drw-graph-legend-min i{display:inline-block;width:7px;height:7px;border-radius:50%}
.drw-gdot.is-book{background:#2dd4bf}
.drw-gdot.is-theme{background:#a78bfa}
.drw-gline{width:14px!important;height:2px!important;border-radius:1px!important;background:#f472b6}
.drw-graph-side{width:265px;flex:none;overflow-y:auto;padding:12px;border-radius:10px;background:#161b22;border:1px solid rgba(240,246,252,.1);color:#f0f6fc;display:flex;flex-direction:column;gap:8px;max-height:520px}
.drw-graph-shell.is-fullscreen .drw-graph-side{max-height:none;background:rgba(22,27,34,.95);color:#f0f6fc}
.drw-graph-svg{width:100%;height:100%;display:block;cursor:grab;user-select:none;touch-action:none}
.drw-graph-svg:active{cursor:grabbing}
.drw-gedge{stroke:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);stroke-width:1.1;transition:opacity .15s ease,stroke-width .15s ease}
.drw-gedge.is-book{stroke:color-mix(in srgb,#2dd4bf 24%,transparent);stroke-dasharray:3 3}
.drw-gedge.is-link{stroke:var(--dsw-alias-brand-primary);stroke-width:1.8}
.drw-gedge.is-lit{stroke:var(--dsw-alias-brand-primary);stroke-width:2.2;opacity:1}
.drw-gedge.is-dim{opacity:.12}
.drw-gnode{cursor:pointer;transition:opacity .15s ease}
.drw-gnode.is-dim{opacity:.18}
.drw-gnode.is-theme .drw-gcircle{fill:color-mix(in srgb,#a78bfa 78%,#1e1b4b);stroke:#ddd6fe;stroke-width:2;filter:drop-shadow(0 0 8px rgba(167,139,250,.45))}
.drw-gnode.is-book .drw-gcircle{fill:color-mix(in srgb,#14b8a6 75%,#0f172a);stroke:#99f6e4;stroke-width:1.6}
.drw-gnode.is-highlight .drw-gcircle{stroke:rgba(255,255,255,.55);stroke-width:1.1}
.drw-gnode.is-focus .drw-gcircle{stroke:#fff;stroke-width:2.4}
.drw-gnote-ring{fill:none;stroke:rgba(255,255,255,.65);stroke-width:1.2;stroke-dasharray:2 2}
.drw-glabel{font-size:11px;fill:var(--dsw-alias-label-primary);pointer-events:none;font-weight:500;paint-order:stroke;stroke:rgba(15,23,42,.75);stroke-width:3px;stroke-linejoin:round}
.drw-gnode.is-theme .drw-glabel{font-size:12px;font-weight:700}
.drw-graph-tip{position:absolute;left:12px;bottom:12px;max-width:320px;padding:9px 11px;border-radius:10px;background:rgba(15,23,42,.92);border:1px solid rgba(255,255,255,.14);color:#f8fafc;font-size:12px;line-height:1.45;pointer-events:none;backdrop-filter:blur(8px)}
.drw-graph-tip strong{display:block;font-size:11.5px;color:#93c5fd;margin-bottom:3px}
.drw-graph-tip p{margin:0}
.drw-graph-tip-note{margin-top:4px!important;color:#fde68a;font-size:11.5px}
.drw-graph-inspector{position:absolute;top:10px;right:10px;bottom:10px;width:280px;max-width:calc(100% - 20px);overflow-y:auto;padding:12px;border-radius:11px;background:rgba(15,23,42,.94);border:1px solid rgba(255,255,255,.16);color:#f8fafc;display:flex;flex-direction:column;gap:8px;backdrop-filter:blur(10px);box-shadow:0 12px 30px rgba(0,0,0,.35)}
.drw-graph-insp-head{display:flex;align-items:center;justify-content:space-between}
.drw-graph-insp-tag{font-size:10.5px;font-weight:600;padding:2px 7px;border-radius:999px;background:rgba(167,139,250,.22);color:#ddd6fe}
.drw-graph-insp-close{border:0;background:transparent;color:#94a3b8;cursor:pointer;font-size:14px;padding:2px 5px}
.drw-graph-insp-title{font-size:13.5px;line-height:1.4;color:#fff}
.drw-graph-insp-sub{font-size:11.5px;color:#94a3b8;margin:0;line-height:1.45}
.drw-graph-insp-quote{margin:0;padding:7px 9px;border-left:2px solid var(--dsw-alias-brand-primary);background:rgba(255,255,255,.05);border-radius:0 7px 7px 0;font-size:12px;line-height:1.5;color:#e2e8f0}
.drw-graph-insp-block{padding:7px 9px;border-radius:8px;background:rgba(255,255,255,.05);font-size:12px;line-height:1.5}
.drw-graph-insp-block strong{display:block;font-size:11px;color:#cbd5e1;margin-bottom:2px}
.drw-graph-insp-block p{margin:0}
.drw-graph-insp-block.is-ai{background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.25)}
.drw-graph-insp-list{display:flex;flex-direction:column;gap:5px}
.drw-graph-timeline{display:flex;align-items:center;gap:10px;padding:7px 12px;border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);flex-wrap:wrap}
.drw-graph-tl-btn{flex:none;display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary);font-size:11.5px;font-weight:600;cursor:pointer;white-space:nowrap}
.drw-graph-tl-btn:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 20%,transparent)}
.drw-graph-tl-range{flex:1;min-width:140px;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.drw-graph-tl-meta{flex:none;display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
.drw-graph-tl-date{font-weight:650;color:var(--dsw-alias-label-primary)}
.drw-tl-wrap{display:flex;flex-direction:column;gap:14px}
.drw-tl-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.drw-tl-pills{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.drw-tl-stages{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.drw-tl-stage{display:flex;flex-direction:column;gap:6px;padding:11px 12px;border-radius:11px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);text-align:left;cursor:pointer;color:inherit;font:inherit;transition:border-color .15s ease,background .15s ease}
.drw-tl-stage:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.drw-tl-stage.is-active{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-tl-stage-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
.drw-tl-stage-date{font-size:13px;font-weight:700;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.drw-tl-stage-stat{font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.drw-tl-stage-books{font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drw-tl-tags{display:flex;flex-wrap:wrap;gap:4px}
.drw-tl-tag{display:inline-flex;align-items:center;gap:3px;font-size:10.5px;padding:2px 7px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-secondary);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-tl-tag.is-new{background:color-mix(in srgb,#f59e0b 16%,transparent);color:#fbbf24;border:1px solid color-mix(in srgb,#f59e0b 32%,transparent)}
.drw-tl-stream{position:relative;display:flex;flex-direction:column;gap:14px;padding-left:18px;border-left:2px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);margin-left:6px}
.drw-tl-day{position:relative;display:flex;flex-direction:column;gap:8px}
.drw-tl-day-dot{position:absolute;left:-24px;top:4px;width:10px;height:10px;border-radius:50%;background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px var(--dsw-alias-bg-base,#0f1218)}
.drw-tl-day-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.drw-tl-day-title{font-size:13.5px;font-weight:700;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.drw-tl-day-sub{font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.drw-tl-items{display:flex;flex-direction:column;gap:6px}
.drw-tl-item{display:flex;flex-direction:column;gap:4px;padding:9px 11px;border-radius:10px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent);text-align:left;cursor:pointer;color:inherit;font:inherit;transition:border-color .15s ease}
.drw-tl-item:hover{border-color:var(--dsw-alias-brand-primary)}
.drw-tl-item-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:var(--dsw-alias-label-secondary)}
.drw-tl-item-quote{font-size:12.5px;line-height:1.5;color:var(--dsw-alias-label-primary)}
.drw-tl-item-note{font-size:12px;line-height:1.45;color:#fde68a;background:color-mix(in srgb,#f59e0b 10%,transparent);padding:5px 8px;border-radius:7px}
.drw-q-wrap{display:flex;flex-direction:column;gap:12px}
.drw-q-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.drw-q-list{display:flex;flex-direction:column;gap:12px}
.drw-q-card{display:flex;flex-direction:column;gap:9px;padding:14px 16px;border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-left:3px solid #38bdf8}
.drw-q-card[data-status=clues]{border-left-color:#f59e0b}
.drw-q-card[data-status=resolved]{border-left-color:#10b981}
.drw-q-card[data-status=shifted]{border-left-color:#a78bfa}
.drw-q-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.drw-q-title{flex:1;min-width:220px;font-size:14.5px;font-weight:700;line-height:1.45;color:var(--dsw-alias-label-primary)}
.drw-q-status-row{display:inline-flex;gap:3px;padding:2px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);flex:none}
.drw-q-status-btn{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11px;padding:3px 8px;border-radius:999px;cursor:pointer;white-space:nowrap;transition:all .14s ease}
.drw-q-status-btn:hover{color:var(--dsw-alias-label-primary)}
.drw-q-status-btn.is-active[data-tone=open]{background:rgba(56,189,248,.22);color:#7dd3fc;font-weight:600}
.drw-q-status-btn.is-active[data-tone=clues]{background:rgba(245,158,11,.22);color:#fcd34d;font-weight:600}
.drw-q-status-btn.is-active[data-tone=resolved]{background:rgba(16,185,129,.22);color:#6ee7b7;font-weight:600}
.drw-q-status-btn.is-active[data-tone=shifted]{background:rgba(167,139,250,.24);color:#ddd6fe;font-weight:600}
.drw-q-orig{display:flex;flex-direction:column;gap:5px}
.drw-q-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.drw-q-book{color:var(--dsw-alias-label-primary);font-weight:500}
.drw-q-link{border:0;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-secondary);font-size:11px;padding:2px 8px;border-radius:999px;cursor:pointer}
.drw-q-link:hover:not(:disabled){color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent)}
.drw-q-quote{margin:0;padding:6px 10px;border-left:2px solid color-mix(in srgb,var(--dsw-alias-label-primary) 22%,transparent);font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.drw-q-clues{display:flex;flex-direction:column;gap:6px;padding-top:4px;border-top:1px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent)}
.drw-q-clues-head{font-size:11.5px;font-weight:600;color:var(--dsw-alias-brand-primary)}
.drw-q-clue{display:flex;flex-direction:column;gap:4px;padding:8px 10px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-q-clue-meta{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-secondary);flex-wrap:wrap}
.drw-q-stance{font-size:10.5px;font-weight:650;padding:1px 6px;border-radius:4px;background:rgba(245,158,11,.18);color:#fcd34d}
.drw-q-stance[data-stance="反驳"]{background:rgba(244,63,94,.18);color:#fda4af}
.drw-q-stance[data-stance="转向"]{background:rgba(167,139,250,.2);color:#ddd6fe}
.drw-q-stance[data-stance="补充"]{background:rgba(56,189,248,.18);color:#7dd3fc}
.drw-q-clue-rm{margin-left:auto;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:13px;padding:0 4px}
.drw-q-clue-rm:hover{color:#f43f5e}
.drw-q-clue-rel{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-primary)}
.drw-q-clue-quote{border:0;background:transparent;text-align:left;padding:0;font:inherit;font-size:11.5px;line-height:1.45;color:var(--dsw-alias-label-secondary);cursor:pointer}
.drw-q-clue-quote:hover{color:var(--dsw-alias-brand-primary)}
.drw-q-reflect{display:flex;flex-direction:column;gap:6px;padding-top:4px}
.drw-q-reflect-text{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;font-size:12px;line-height:1.5;padding:7px 10px;border-radius:8px;background:color-mix(in srgb,#10b981 10%,transparent);color:var(--dsw-alias-label-primary)}
.drw-q-add-reflect{align-self:flex-start;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11.5px;cursor:pointer;padding:2px 0}
.drw-q-add-reflect:hover{color:var(--dsw-alias-brand-primary)}
.drw-q-textarea{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:1.5;resize:vertical;outline:none}
.drw-q-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.drw-q-reflect-acts{display:flex;align-items:center;gap:8px}
.drw-reader-progress{flex:none;display:flex;align-items:center;gap:10px;height:34px;padding:0 14px;border-top:.5px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-base) 88%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:var(--dsw-alias-label-secondary);font-size:11.5px;font-variant-numeric:tabular-nums;user-select:none;-webkit-user-select:none}
.drw-rprog-where{flex:none;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-weight:500}
.drw-rprog-track-wrap{position:relative;flex:1;min-width:80px;height:20px;display:flex;align-items:center;cursor:pointer;touch-action:none}
.drw-rprog-track{position:relative;width:100%;height:5px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);transition:height .12s ease}
.drw-rprog-track-wrap:hover .drw-rprog-track,.drw-rprog-track-wrap.is-dragging .drw-rprog-track{height:7px}
.drw-rprog-fill{position:absolute;left:0;top:0;bottom:0;border-radius:999px;background:var(--dsw-alias-brand-primary);transition:width .12s ease}
.drw-rprog-track-wrap.is-dragging .drw-rprog-fill{transition:none}
.drw-rprog-thumb{position:absolute;top:50%;width:12px;height:12px;border-radius:50%;background:var(--dsw-alias-brand-primary);border:2px solid var(--dsw-alias-bg-base);box-shadow:0 1px 4px rgba(0,0,0,.28);transform:translate(-50%,-50%) scale(.85);opacity:0;transition:opacity .12s ease,transform .12s ease;pointer-events:none}
.drw-rprog-track-wrap:hover .drw-rprog-thumb,.drw-rprog-track-wrap.is-dragging .drw-rprog-thumb{opacity:1;transform:translate(-50%,-50%) scale(1)}
.drw-rprog-tip{position:absolute;bottom:24px;transform:translateX(-50%);padding:3px 8px;border-radius:6px;background:var(--dsw-alias-bg-overlay,#14171f);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);font-size:11px;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.22);pointer-events:none;z-index:12}
.drw-rprog-pct{flex:none;min-width:30px;text-align:right;color:var(--dsw-alias-label-secondary);font-size:11px}
.drw-graph-hint{font-size:11px;color:var(--dsw-alias-label-secondary);padding:0 2px}
`;

