import json
import re
import sys

def parse_lighthouse(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Find the lh-lhr string inside the HTML script tags.
    # It usually looks like: <script>window.__LIGHTHOUSE_JSON__ = {...};</script>
    match = re.search(r'window\.__LIGHTHOUSE_JSON__\s*=\s*(\{.*?\})\s*</script>', content, re.DOTALL)
    if not match:
        print("Could not find Lighthouse JSON in HTML")
        return

    data = json.loads(match.group(1))
    
    # Print the scores
    categories = data.get('categories', {})
    print("--- SCORES ---")
    for k, v in categories.items():
        print(f"{v.get('title')}: {v.get('score', 0) * 100}")

    print("\n--- PERFORMANCE OPPORTUNITIES ---")
    audits = data.get('audits', {})
    for audit_id, audit in audits.items():
        if audit.get('details') and audit['details'].get('type') == 'opportunity':
            if audit.get('score') is not None and audit['score'] < 1:
                # Top level opportunity saving
                print(f"[{audit_id}] {audit.get('title')}: saves {audit['details'].get('overallSavingsMs', 0)} ms")

    print("\n--- FAILED DIAGNOSTICS ---")
    for audit_id, audit in audits.items():
        # LCP, CLS, TBT
        if audit_id in ['largest-contentful-paint', 'cumulative-layout-shift', 'total-blocking-time', 'first-contentful-paint', 'speed-index']:
            print(f"[{audit_id}] {audit.get('title')}: {audit.get('displayValue')}")
        if audit.get('score') is not None and audit['score'] < 0.8 and audit.get('scoreDisplayMode') != 'informative':
            if audit_id not in ['largest-contentful-paint', 'cumulative-layout-shift', 'total-blocking-time', 'first-contentful-paint', 'speed-index']:
                if 'details' not in audit or audit['details'].get('type') != 'opportunity':
                    print(f"[{audit_id}] Fail: {audit.get('title')} (score: {audit.get('score')})")

parse_lighthouse(r'c:\Users\M7mod\Desktop\manasa\localhost_3000-20260401T191906.html')
