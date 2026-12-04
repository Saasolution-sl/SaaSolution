"""Generate UI catalogues locally from the site's installed Argos/CTranslate2 language models."""
import json
import re
import subprocess
from pathlib import Path

import ctranslate2
import sentencepiece as spm

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'lib/media-network/locales'
PACKAGES = Path.home() / '.local/share/argos-translate/packages'
protected = re.compile(r'(hello@saasolution\.es|https://|SaaSolution Media Network|SaaSolutions SL|HospitalityTV|Stripe|H\.264|MP4|HTML5|\d+(?:[.:]\d+)*%?)')
keys = json.loads(subprocess.check_output(['node', 'scripts/media-network-copy.mjs'], cwd=ROOT))

existing = [json.loads((ROOT / path).read_text(encoding='utf-8')) for path in
            ('app/i18n/translations.json', 'lib/consulting/translations.json', 'app/i18n/manual-overrides.json')]
OUT.mkdir(exist_ok=True)
for locale in ('nl', 'ar', 'pt', 'fr', 'de'):
    package = next(p for p in PACKAGES.iterdir() if (p / 'metadata.json').exists()
                   and json.loads((p / 'metadata.json').read_text())['to_code'] == locale)
    tokenizer = spm.SentencePieceProcessor(model_file=str(package / 'sentencepiece.model'))
    model = ctranslate2.Translator(str(package / 'model'), device='cpu', compute_type='int8', intra_threads=4)
    cached = {}
    for table in existing:
        cached.update(table.get(locale, {}))
    output = OUT / (locale + '.json')
    if output.exists():
        cached.update(json.loads(output.read_text(encoding='utf-8')))
    missing = [key for key in keys if key not in cached]
    for i in range(0, len(missing), 48):
        batch = missing[i:i+48]
        results = model.translate_batch([tokenizer.encode(s, out_type=str) for s in batch], beam_size=3)
        for key, result in zip(batch, results):
            cached[key] = ''.join(result.hypotheses[0]).replace('▁', ' ').strip()
    for key in keys:
        if all(token in cached[key] for token in protected.findall(key)):
            continue
        parts = protected.split(key)
        for i in range(0, len(parts), 2):
            part = parts[i]
            if not re.search(r'[A-Za-z]', part):
                continue
            result = model.translate_batch([tokenizer.encode(part.strip(), out_type=str)], beam_size=3)[0]
            translated = ''.join(result.hypotheses[0]).replace('▁', ' ').strip()
            parts[i] = (' ' if part[0].isspace() else '') + translated + (' ' if part[-1].isspace() else '')
        cached[key] = ''.join(parts)
    output.write_text(json.dumps({k: cached[k] for k in keys}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(locale, len(keys), flush=True)
