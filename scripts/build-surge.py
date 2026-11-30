#!/usr/bin/env python3
"""Make the existing Surge mirror from the canonical gh-pages build."""
from pathlib import Path
import re, shutil, subprocess
source=Path.cwd()
out=source/'_surge'
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(source,out,ignore=shutil.ignore_patterns('.git','.github','scripts','_surge','node_modules'))
base=re.compile(r'(?<![\w.\-])/7store/')
base_end=re.compile(r'''(?<![\w.\-])/7store(?=["'`\s)])''')
for p in out.rglob('*'):
    if p.is_file() and p.suffix in {'.html','.js','.css','.json','.webmanifest','.txt','.xml','.svg'}:
        s=p.read_text()
        p.write_text(base_end.sub('/',base.sub('/',s)))
(out/'CNAME').write_text('7store.surge.sh\n')
(out/'deploy-version.json').write_text('{"commit":"'+subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()+'"}\n')
print('Built Surge mirror in _surge; canonical absolute URLs unchanged.')
