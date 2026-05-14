
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter


class SplitDocs:


    def __init__(self, chunk_size: int = 800, chunk_overlap: int = 80):
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            length_function=len,
            is_separator_regex=False,
        )


    def split_documents(self, documents: list[Document]):
        return self.text_splitter.split_documents(documents)
