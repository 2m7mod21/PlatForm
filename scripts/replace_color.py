import os

file_path = r"c:\Users\M7mod\Desktop\manasa\src\app\(student)\courses\[id]\page.tsx"
with open(file_path, "r", encoding="utf-8") as file:
    content = file.read()

# Replace emerald with violet
new_content = content.replace("emerald", "violet")

with open(file_path, "w", encoding="utf-8") as file:
    file.write(new_content)

print(f"Replaced emerald with violet in {file_path}")
