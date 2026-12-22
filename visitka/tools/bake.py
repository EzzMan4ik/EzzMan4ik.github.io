"""Модели из мода CursedVisuals -> компактный public/models/arsenal.json. Запуск: python tools/bake.py <папка assets/cursedvisuals>"""
import json, sys, os
from PIL import Image
A, O = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'public', 'models')
ITEMS = {f'sword_{n}': [f'sword_{n}'] for n in ('bloodfang', 'cursedfang', 'frostbane', 'grimedge', 'voidrend')}
ITEMS |= {f'scythe_{n}': [f'scythe_{n}'] for n in ('reaper', 'hellfire', 'soulharvester')} | {'shield_demon': ['shield_demon']}
ITEMS |= {'pet_imp': [f'pet_imp_{p}_crimson' for p in ('body', 'wing_l', 'wing_r')], 'pet_skull': ['pet_skull_head_ember', 'pet_skull_jaw_ember'], 'pet_crown': ['pet_crown_void']}
FACES = ('north', 'south', 'east', 'west', 'up', 'down')
out, multi = {}, 0
for name, parts in ITEMS.items():
    els = []
    for part in parts:
        m = json.load(open(f'{A}/models/item/{part}.json', encoding='utf-8')); tex = m['textures']['t'].split('/')[-1]
        for e in m['elements']:
            r = e.get('rotation') or {}; a = [r.get(k, 0) for k in 'xyz']
            if 'axis' in r: a['xyz'.index(r['axis'])] = r['angle']
            multi += sum(bool(x) for x in a) > 1; assert not r.get('rescale')
            els.append([e['from'] + e['to'], a + r.get('origin', [8, 8, 8]), e.get('light_emission', 0), [e['faces'].get(f, {}).get('uv', 0) for f in FACES]])
    out[name] = {'t': tex, 'e': els}; Image.open(f'{A}/textures/item/{tex}.png').convert('RGBA').save(f'{O}/{tex}.png', optimize=True)
json.dump(out, open(f'{O}/arsenal.json', 'w'), separators=(',', ':')); print('предметов', len(out), 'с двумя осями', multi, os.path.getsize(f'{O}/arsenal.json') // 1024, 'КБ')
