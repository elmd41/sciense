"""Fix Python 3.8 typing compatibility - replace union syntax with Optional."""
import re
from pathlib import Path

# Directories to process
DIRS = [
    Path("d:/DeLu/Sciense/backend_py"),
]

def fix_union_types(content: str) -> str:
    """Replace X | None with Optional[X]."""
    # Pattern: dict[str, Any] | None -> Optional[Dict[str, Any]]
    # Pattern: list[dict[str, Any]] | None -> Optional[List[Dict[str, Any]]]
    # Pattern: str | None -> Optional[str]
    # etc.
    
    lines = content.split('\n')
    new_lines = []
    
    for line in lines:
        # Skip comment lines
        if line.strip().startswith('#'):
            new_lines.append(line)
            continue
        
        # Replace ... | None patterns (but not inside strings)
        # Match type annotations like " -> dict[str, Any] | None:" or " = dict[str, Any] | None"
        
        # Handle complex patterns first (with brackets)
        # Pattern: dict[...] | None or list[...] | None or Dict[...] | None or List[...] | None
        line = re.sub(
            r'(\b(?:Dict|List|Set|Tuple|dict|list|set|tuple)\[[^\]]+\])\s*\|\s*None\b',
            r'Optional[\1]',
            line
        )
        
        # Handle simple patterns: str | None, int | None, etc.
        # But avoid matching inside strings
        line = re.sub(
            r'(\b(?:str|int|float|bool|bytes|Any)\s*)\|\s*None\b',
            r'Optional[\1]',
            line
        )
        
        # Handle other type patterns like "dict[str, str] | None" (may have nested brackets)
        # This is more complex, let's do it in multiple passes
        
        new_lines.append(line)
    
    return '\n'.join(new_lines)

def add_optional_import(content: str) -> str:
    """Add Optional to typing imports if not present."""
    if 'Optional[' not in content:
        return content
    
    # Find existing typing import
    typing_import_match = re.search(r'from typing import ([^\n]+)', content)
    
    if typing_import_match:
        existing = typing_import_match.group(1)
        imports = set(s.strip() for s in existing.split(','))
        imports.add('Optional')
        new_import = ', '.join(sorted(imports))
        content = content.replace(
            typing_import_match.group(0),
            f'from typing import {new_import}'
        )
    
    return content

def process_file(filepath: Path) -> bool:
    """Process a single file. Returns True if changes were made."""
    try:
        content = filepath.read_text(encoding='utf-8')
    except Exception as e:
        print(f"Error reading {filepath}: {e}")
        return False
    
    original = content
    
    # Fix union types
    content = fix_union_types(content)
    
    # Add Optional import if needed
    content = add_optional_import(content)
    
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
