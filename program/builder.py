#!/usr/bin/env python3
"""
Manasa Platform — Smart Builder V7.0 (Clean Code Edition)
========================================================
"""

import json, os, sys, zipfile, re, time, hashlib
from pathlib import Path
from datetime import datetime, timedelta

# ── Terminal Colors ──────────────────────────────────────────────────────────
class C:
    RESET  = "\033[0m";  BOLD   = "\033[1m";  DIM    = "\033[2m"
    GREEN  = "\033[92m"; YELLOW = "\033[93m"; CYAN   = "\033[96m"
    RED    = "\033[91m"; BLUE   = "\033[94m"; WHITE  = "\033[97m"

def p(text, color=C.RESET, bold=False):
    print(f"{C.BOLD if bold else ''}{color}{text}{C.RESET}")

# ── Interactive Checklist ─────────────────────────────────────────────────────
def interactive_checklist(features):
    required = {k: v for k, v in features.items() if v.get("required")}
    optional = {k: v for k, v in features.items() if not v.get("required")}
    opt_keys = list(optional.keys())
    selected_opt = [False] * len(opt_keys)
    while True:
        os.system("cls" if os.name == "nt" else "clear")
        p("\n" + "="*64, C.CYAN); p("   Custom Feature Selection (V7.0)", C.CYAN, bold=True); p("="*64, C.CYAN)
        p("\n📌 Required Modules:", C.YELLOW, bold=True)
        for k, v in required.items(): p(f"    [✔] {k:<22} {v['label']}", C.WHITE)
        p("\n⚙️  Select Optional Features:", C.CYAN, bold=True)
        for i, k in enumerate(opt_keys):
            mark = f"{C.GREEN}[✔]{C.RESET}" if selected_opt[i] else "[ ]"
            p(f"    {i+1:>2}. {mark} {k:<22} {optional[k]['label']}", C.WHITE if selected_opt[i] else C.DIM)
        p("\n  (A)ll | (N)one | Number to Toggle | Enter to Confirm", C.DIM)
        inp = input(C.YELLOW + "\nChoice: " + C.RESET).strip().upper()
        if inp == "": break
        elif inp == "A": selected_opt = [True] * len(opt_keys)
        elif inp == "N": selected_opt = [False] * len(opt_keys)
        else:
            try:
                for num in inp.replace(",", " ").split():
                    idx = int(num) - 1
                    if 0 <= idx < len(opt_keys): selected_opt[idx] = not selected_opt[idx]
            except: pass
    selected = set(required.keys())
    for i, k in enumerate(opt_keys):
        if selected_opt[i]: selected.add(k)
    return selected

# ── Smart Pruner ─────────────────────────────────────────────────────────────
class SmartPruner:
    def __init__(self, selected_paths, selected_features, all_features):
        self.allowed_paths = {str(Path(p)).replace('\\', '/') for p in selected_paths}
        self.forbidden_routes = []
        for feat, data in all_features.items():
            if feat not in selected_features:
                for page in data.get("pages", []):
                    route = re.search(r'/(?:admin/)?(?:dashboard|forum|courses|bookstore|wallet|profile|progress|quizzes|exam-results|certificates|about|privacy|users|admins|grading|payments|coupons|tracking|books|support|announcements|analytics|settings)', page)
                    if route: self.forbidden_routes.append(route.group(0))

    def is_path_allowed(self, path):
        rel = path.replace('@/', 'src/')
        return any(allowed.startswith(rel) for allowed in self.allowed_paths)

    def prune_content(self, content, filename):
        is_code = any(filename.endswith(ext) for ext in ['.tsx', '.ts', '.js', '.jsx'])
        if not is_code: return content
        
        # Remove unused navigation links
        for route in set(self.forbidden_routes):
            content = re.sub(rf'<Link[^>]*href=["\']{route}["\'][^>]*>.*?</Link>', '', content, flags=re.DOTALL)
            content = re.sub(rf'<a[^>]*href=["\']{route}["\'][^>]*>.*?</a>', '', content, flags=re.DOTALL)
            content = re.sub(rf'\{{\s*href:\s*["\']{route}["\'].*?\}}', '', content, flags=re.DOTALL)
        
        # Remove unused imports and components
        lines = content.splitlines()
        new_lines = []
        removed_comps = set()
        import_re = re.compile(r'(?:import\s+(?:{?\s*(\w+)\s*}?)|const\s+(\w+)\s*=\s*dynamic).*?["\']@/(.*?)["\']')
        for line in lines:
            match = import_re.search(line)
            if match:
                comp, dyn_comp, path = match.groups()
                if not self.is_path_allowed('@/' + path):
                    if comp or dyn_comp: removed_comps.add(comp or dyn_comp)
                    continue
            new_lines.append(line)
        
        content = "\n".join(new_lines)
        for comp in removed_comps:
            if comp in ['React', 'next']: continue
            content = re.sub(rf'<{comp}[^>]*/>', '', content)
            content = re.sub(rf'<{comp}[^>]*>.*?</{comp}>', '', content, flags=re.DOTALL)
        
        return content

# ── Main Logic ───────────────────────────────────────────────────────────────
PROFILES = {
    "1": ("Full", "Everything included", ["auth", "student_dashboard", "courses", "quizzes", "wallet", "certificates", "forum", "bookstore", "parent_portal", "pwa", "i18n"]),
    "2": ("Academy", "Academy (No Forum/Store)", ["auth", "student_dashboard", "courses", "quizzes", "certificates", "pwa"]),
    "3": ("E-Commerce", "Store & Wallet only", ["auth", "wallet", "bookstore", "pwa"]),
    "4": ("Basic", "Courses only", ["auth", "student_dashboard", "courses"])
}

def main():
    os.system("cls" if os.name == "nt" else "clear")
    p("="*64, C.CYAN, bold=True); p("   Manasa Platform — Smart Builder V7.0 (Clean)", C.CYAN, bold=True); p("="*64, C.CYAN)
    
    with open("features.json", encoding="utf-8") as f: all_features = json.load(f)["features"]
    
    p("\n📋 Build Profiles:", C.YELLOW, bold=True)
    for k, v in PROFILES.items(): p(f"   {k}. {v[0]:<12} | {v[1]}", C.WHITE)
    p(f"   5. CUSTOM       | Manual Selection Checklist", C.WHITE)
    
    choice = input(C.CYAN + "\nChoice (Default 1): " + C.RESET) or "1"
    if choice == "5": selected = interactive_checklist(all_features)
    else: selected = set(PROFILES.get(choice, PROFILES["1"])[2])

    # Resolve dependencies
    resolved, changed = set(selected), True
    while changed:
        changed = False
        for key in list(resolved):
            for dep in all_features[key].get("depends_on", []):
                if dep not in resolved: resolved.add(dep); changed = True
    selected = resolved

    branding = {"site_name": input(C.WHITE + "\nPlatform Name: " + C.RESET) or "Manasa Platform", "client_name": input(C.WHITE + "Client Name: " + C.RESET) or "Client"}
    trial_days = int(input(C.YELLOW + "Trial Mode (Days, 0 to disable): " + C.RESET) or "0")
    expiry_ts = int((datetime.now() + timedelta(days=trial_days)).timestamp() * 1000) if trial_days > 0 else 0

    # Collect all needed files
    all_paths = set(["package.json", "next.config.ts", "tailwind.config.ts", "tsconfig.json", "postcss.config.mjs", "eslint.config.mjs", "middleware.ts", ".env.example", "public/icon.png", "public/manifest.json", "public/sw.js"])
    for key in selected:
        feat = all_features[key]
        for k in ["pages", "components", "extra_files", "api_routes"]: 
            all_paths.update(p.split("←")[0].strip() for p in feat.get(k, []))
    
    actual_files = set()
    for p_path in all_paths:
        full = Path(".") / p_path
        if full.exists():
            if full.is_file(): actual_files.add(str(full.relative_to(".")).replace('\\', '/'))
            else:
                for f in full.rglob("*"):
                    if f.is_file(): actual_files.add(str(f.relative_to(".")).replace('\\', '/'))

    pruner = SmartPruner(actual_files, selected, all_features)
    out_name = f"manasa_build_{branding['client_name'].replace(' ', '_')}.zip"
    
    p(f"\n📦 Building Clean Project...", C.CYAN)
    with zipfile.ZipFile(out_name, "w", zipfile.ZIP_DEFLATED) as zf:
        for rel_f in sorted(actual_files):
            if any(ex in rel_f for ex in ['.next', 'node_modules', '.git']): continue
            content = Path(rel_f).read_text(encoding="utf-8", errors="ignore")
            
            # Prune unused features
            content = pruner.prune_content(content, Path(rel_f).name)
            
            # Branding
            content = content.replace("Manasa English Academy", branding['site_name']).replace("مستر أحمد سامي", branding['site_name'])
            
            # Trial Lock (Optional)
            if trial_days > 0 and rel_f.endswith("layout.tsx"):
                lock_js = f"useEffect(()=>{{if(Date.now()>{expiry_ts}){{document.body.innerHTML='<div style=\"height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0f172a;color:white;font-family:sans-serif;text-align:center;padding:20px;\"><h1 style=\"color:#f43f5e;font-size:48px;\">🔒 Trial Expired</h1><p style=\"font-size:20px;color:#94a3b8;\">The license for <b>{branding['site_name']}</b> has expired.</p></div>';document.body.style.overflow='hidden'}}}},[])"
                if "useEffect" not in content: content = content.replace('import {', 'import { useEffect,')
                content = content.replace("return (", f"{lock_js}\n  return (")
            
            zf.writestr(rel_f, content)

        # SQL
        sql_map = {"forum": ["forum_schema.sql"], "bookstore": ["bookstore_schema.sql"], "courses": ["database_setup.sql"], "quizzes": ["create_questions_table.sql"], "wallet": ["wallet_coupon_setup.sql"]}
        to_inc = ["database_setup.sql"]
        for feat in selected:
            if feat in sql_map: to_inc.extend(sql_map[feat])
        final_sql = "-- CLEAN DATABASE SETUP\n"
        for fn in set(to_inc):
            ps = Path(f"sql code/{fn}")
            if ps.exists(): final_sql += f"\n-- {fn}\n" + ps.read_text(encoding="utf-8", errors="ignore") + "\n"
        zf.writestr("database/supabase_setup.sql", final_sql)
        zf.writestr("LICENSE.txt", f"CLIENT: {branding['client_name']}\nEXPIRY: {datetime.fromtimestamp(expiry_ts/1000) if trial_days > 0 else 'NEVER'}")

    p(f"\n✅ Build 7.0 Clean Success! File: {out_name}", C.GREEN, bold=True)

if __name__ == "__main__": main()
