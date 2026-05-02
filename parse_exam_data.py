import pdfplumber
import json
import re
import sys
import os


def clean(text):
    if text is None:
        return ''
    return ' '.join(str(text).split())


def parse_id_range(text):
    text = clean(text)
    parts = re.split(r'\s*[-–—]\s*', text, maxsplit=1)
    if len(parts) == 2 and parts[0] and parts[1]:
        return parts[0].strip(), parts[1].strip()
    return text.strip(), text.strip()


def parse_date_session(text):
    text = clean(text)
    if ',' in text:
        idx = text.index(',')
        return text[:idx].strip(), text[idx + 1:].strip()
    return text, ''


def parse_pdf(pdf_path):
    all_entries = []

    with pdfplumber.open(pdf_path) as pdf:
        current_comp_code = ''
        current_course_no = ''
        current_course_title = ''
        current_date = ''
        current_session = ''

        for page_num, page in enumerate(pdf.pages):
            tables = page.extract_tables({
                "vertical_strategy": "lines",
                "horizontal_strategy": "lines"
            })

            for table in tables:
                for row in table:
                    if not row or len(row) < 6:
                        continue

                    comp_code = clean(row[0])
                    course_no = clean(row[1])
                    course_title = clean(row[2])
                    date_session = clean(row[3])
                    room_no = clean(row[4])
                    id_numbers = clean(row[5])

                    # Skip header rows
                    if comp_code.upper() in ('COMP CODE', 'COMP\nCODE', 'COMP'):
                        continue
                    if course_no.upper() in ('COURSE NO', 'COURSE\nNO'):
                        continue

                    # Update running course context (merged cells only appear in first row)
                    if comp_code:
                        current_comp_code = comp_code
                    if course_no:
                        current_course_no = course_no
                    if course_title:
                        current_course_title = course_title
                    if date_session:
                        current_date, current_session = parse_date_session(date_session)

                    if not room_no or not id_numbers:
                        continue

                    # Skip IPC Labs / "All Students" rows (no specific room)
                    if 'ipc' in room_no.lower():
                        continue
                    if 'all student' in id_numbers.lower():
                        continue
                    if 'refer' in id_numbers.lower():
                        continue

                    start_id, end_id = parse_id_range(id_numbers)

                    # Validate that IDs look like BITS IDs (alphanumeric, reasonable length)
                    if not start_id or not end_id:
                        continue
                    if len(start_id) < 5 or len(end_id) < 5:
                        continue

                    if current_course_title and current_date:
                        all_entries.append({
                            'comp_code': current_comp_code,
                            'course_no': current_course_no,
                            'course_title': current_course_title,
                            'date': current_date,
                            'session': current_session.strip(),
                            'room': room_no,
                            'start_id': start_id,
                            'end_id': end_id,
                        })

    return all_entries


def main():
    pdf_path = r'C:\Users\Vansh Malik\Downloads\ExamSeatingArrangment-1.pdf'
    if len(sys.argv) > 1:
        pdf_path = sys.argv[1]

    if not os.path.exists(pdf_path):
        print(f"ERROR: PDF not found at {pdf_path}", file=sys.stderr)
        sys.exit(1)

    print(f"Parsing {pdf_path}...", file=sys.stderr)
    entries = parse_pdf(pdf_path)
    print(f"Parsed {len(entries)} room-exam entries.", file=sys.stderr)

    if entries:
        print("Sample entries:", file=sys.stderr)
        for e in entries[:3]:
            print(f"  {e}", file=sys.stderr)

    base = os.path.dirname(__file__)
    json_str = json.dumps(entries, indent=2, ensure_ascii=False)

    js_path = os.path.join(base, 'exam_data.js')
    with open(js_path, 'w', encoding='utf-8') as f:
        f.write(f'const EXAM_DATA = {json_str};\n')
    print(f"Written to {js_path}", file=sys.stderr)

    json_path = os.path.join(base, 'exam_data.json')
    with open(json_path, 'w', encoding='utf-8') as f:
        f.write(json_str + '\n')
    print(f"Written to {json_path}", file=sys.stderr)


if __name__ == '__main__':
    main()
