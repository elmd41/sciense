"""Fix Python 3.8 typing compatibility by replacing builtin generics with typing module generics."""
import re
from pathlib import Path

# Directories to process
DIRS = [
    Path("d:/DeLu/Sciense/backend_py"),
]

# Patterns to replace (only in type annotations, not in actual code)
# We need to be careful not to replace things like `items: list = []`
REPLACEMENTS = [
    # Match dict[...] -> Dict[...]
    (r'\bdict\[', r'Dict['),
    # Match list[...] -> List[...]
    (r'\blist\[', r'List['),
    # Match set[...] -> Set[...]
    (r'\bset\[', r'Set['),
    # Match tuple[...] -> Tuple[...]
    (r'\btuple\[', r'Tuple['),
]

def add_typing_imports(content: str) -> str:
    """Add typing imports if not present."""
    # Check if we need to add imports
    needs_dict = 'Dict[' in content
    needs_list = 'List[' in content
    needs_set = 'Set[' in content
    needs_tuple = 'Tuple[' in content
    
    if not any([needs_dict, needs_list, needs_set, needs_tuple]):
        return content
    
    # Find existing typing import
    typing_import_match = re.search(r'from typing import ([^\n]+)', content)
    
    if typing_import_match:
        # Add to existing import
        existing = typing_import_match.group(1)
        imports = set(s.strip() for s in existing.split(','))
        if needs_dict:
            imports.add('Dict')
        if needs_list:
            imports.add('List')
        if needs_set:
            imports.add('Set')
        if needs_tuple:
            imports.add('Tuple')
        new_import = ', '.join(sorted(imports))
        content = content.replace(
            typing_import_match.group(0),
            f'from typing import {new_import}'
        )
    else:
        # Add new import after __future__ import if present
        future_match = re.search(r'from __future__ import[^\n]+\n', content)
        if future_match:
            new_imports = []
            if needs_dict:
                new_imports.append('Dict')
            if needs_list:
                new_imports.append('List')
            if needs_set:
                new_imports.append('Set')
            if needs_tuple:
                new_imports.append('Tuple')
            insert_pos = future_match.end()
            content = content[:insert_pos] + f'\nfrom typing import {", ".join(new_imports)}\n' + content[insert_pos:]
    
    return content

def process_file(filepath: Path) -> bool:
    """Process a single file. Returns True if changes were made."""
    try:
        content = filepath.read_text(encoding='utf-8')
    except Exception as e:
        print(f"Error reading {filepath}: {e}")
        return False
    
    original = content
    
    # Apply replacements
    for pattern, replacement in REPLACEMENTS:
        content = re.sub(pattern, replacement, content)
    
    # Add typing imports if needed
    content = add_typing_imports(content)
    
    if content != original:
        filepath.write_text(content, encoding='utf-8')
        print(f"Fixed: {filepath}")
        return True
    return False

def main():
    total_fixed = 0
    for dir_path in DIRS:
        for filepath in dir_path.rglob('*.py'):
            if process_file(filepath):
                total_fixed += 1
    print(f"\nTotal files fixed: {total_fixed}")

if __name__ == '__main__':
    main()
