from pathlib import Path

from langchain_core.documents import Document
from pypdf import PdfReader
from langchain_text_splitters import RecursiveCharacterTextSplitter


class LoadDocs:
    def __init__(self):
        self.pdf_path = Path("data/pdfs")

    def load_documents(self):
        documents = []

        for pdf_path in sorted(self.pdf_path.glob("*.pdf")):
            reader = PdfReader(pdf_path)
            for page_number, page in enumerate(reader.pages):
                text = page.extract_text() or ""
                documents.append(
                    Document(
                        page_content=text,
                        metadata={
                            "source": str(pdf_path),
                            "page": page_number,
                        },
                    )
                )

        return documents

    def split_documents(self, documents: list[Document]):
        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=800,
            chunk_overlap=80,
            length_function=len,
            is_separator_regex=False,
        )
        return text_splitter.split_documents(documents)
