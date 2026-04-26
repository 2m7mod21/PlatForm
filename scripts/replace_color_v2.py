import os

file_path = r"c:\Users\M7mod\Desktop\manasa\src\app\(student)\courses\[id]\page.tsx"
with open(file_path, "r", encoding="utf-8") as file:
    content = file.read()

# Replace emerald with indigo
new_content = content.replace("emerald", "indigo")

with open(file_path, "w", encoding="utf-8") as file:
    file.write(new_content)

print(f"Replaced emerald with indigo in {file_path}")
