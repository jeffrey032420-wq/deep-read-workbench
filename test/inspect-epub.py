import zipfile, os, sys

p = r"C:\Users\梁泽丰\Documents\Obsidian Vault\Books\与神对话 (完整版)(套装共5册) ( etc.) (z-library.sk, 1lib.sk, z-lib.sk) 2.epub"
print('exists', os.path.exists(p), os.path.getsize(p))
z = zipfile.ZipFile(p)
names = z.namelist()
print('entries', len(names))
for n in names[:20]:
    print('  ', n)
print('container', 'META-INF/container.xml' in names)
print('encryption', 'META-INF/encryption.xml' in names)
if 'META-INF/container.xml' in names:
    print(z.read('META-INF/container.xml').decode('utf-8', 'replace')[:600])
print('bad zip test', z.testzip())
