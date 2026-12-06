import zipfile, re
from xml.etree import ElementTree as ET

p = r"C:\Users\梁泽丰\Documents\Obsidian Vault\Books\与神对话 (完整版)(套装共5册) ( etc.) (z-library.sk, 1lib.sk, z-lib.sk) 2.epub"
z = zipfile.ZipFile(p)
opf = ET.fromstring(z.read('OEBPS/content.opf'))
ns = {'opf': 'http://www.idpf.org/2007/opf'}
items = {i.get('id'): i.get('href') for i in opf.findall('.//opf:item', ns)}
spine = opf.findall('.//opf:spine/opf:itemref', ns)
texts = []
for ref in spine:
    href = items[ref.get('idref')]
    raw = z.read('OEBPS/' + href).decode('utf-8', 'replace')
    body = re.sub(r'(?is)<(script|style).*?</\1>', ' ', raw)
    body = re.sub(r'(?s)<[^>]+>', ' ', body)
    body = re.sub(r'\s+', ' ', body).strip()
    texts.append(body)
print('chapters', len(texts), 'total chars', sum(len(t) for t in texts))
for i, t in enumerate(texts[:4]):
    print(i, len(t), t[:80])
print('non-empty', sum(1 for t in texts if t))
