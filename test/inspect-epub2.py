import zipfile, re, os
from xml.etree import ElementTree as ET

p = r"C:\Users\梁泽丰\Documents\Obsidian Vault\Books\与神对话 (完整版)(套装共5册) ( etc.) (z-library.sk, 1lib.sk, z-lib.sk) 2.epub"
z = zipfile.ZipFile(p)
opf = z.read('OEBPS/content.opf')
root = ET.fromstring(opf)
ns = {'opf': 'http://www.idpf.org/2007/opf'}
items = {}
for item in root.findall('.//opf:item', ns):
    items[item.get('id')] = (item.get('href'), item.get('media-type'))
spine = root.findall('.//opf:spine/opf:itemref', ns)
print('spine', len(spine), 'manifest', len(items))
print('metadata title:', root.findtext('.//{http://purl.org/dc/elements/1.1/}title'))
print('version', root.get('version'))
sizes = []
for i, ref in enumerate(spine[:5]):
    href, mt = items[ref.get('idref')]
    data = z.read('OEBPS/' + href)
    sizes.append((href, len(data)))
    print(i, href, mt, len(data), data[:80])
print('total spine bytes', sum(len(z.read('OEBPS/' + items[ref.get('idref')][0])) for ref in spine))
# count text and inspect first doc
first = z.read('OEBPS/' + items[spine[0].get('idref')][0])
print('first doc head', first[:300])
