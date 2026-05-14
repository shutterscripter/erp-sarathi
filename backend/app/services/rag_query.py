import os
import warnings
from functools import lru_cache

from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_community.llms.ollama import Ollama
from langchain_core._api import LangChainDeprecationWarning
from langchain_core.prompts import ChatPromptTemplate

from app.services.embedding import CHROMA_PATH, Embedding


PROMPT_TEMPLATE = """
Answer the question based only on the following context:

{context}

---

Answer the question based on the above context: {question}
"""


def query_rag(query_text: str):
    prompt, sources = build_rag_prompt(query_text)
    model = get_chat_model()
    response_text = model.invoke(prompt)

    return {
        "answer": response_text,
        "sources": sources,
    }


def stream_rag(query_text: str):
    yield {
        "event": "status",
        "data": "retrieving",
    }

    prompt, sources = build_rag_prompt(query_text)

    yield {
        "event": "sources",
        "data": sources,
    }
    yield {
        "event": "status",
        "data": "generating",
    }

    model = get_chat_model()
    for chunk in model.stream(prompt):
        yield {
            "event": "token",
            "data": chunk,
        }

    yield {
        "event": "done",
        "data": "",
    }


def build_rag_prompt(query_text: str):
    load_dotenv()

    db = get_vector_db()

    results = db.similarity_search_with_score(query_text, k=5)
    context_text = "\n\n---\n\n".join([doc.page_content for doc, _score in results])

    prompt_template = ChatPromptTemplate.from_template(PROMPT_TEMPLATE)
    prompt = prompt_template.format(context=context_text, question=query_text)
    sources = [doc.metadata.get("id", None) for doc, _score in results]

    return prompt, sources


@lru_cache(maxsize=1)
def get_vector_db():
    embedding = Embedding()
    return Chroma(
        persist_directory=os.getenv("CHROMA_PATH", CHROMA_PATH),
        embedding_function=embedding.get_embedding_function(),
    )


@lru_cache(maxsize=1)
def get_chat_model():
    model_name = os.getenv("CHAT_MODEL", "llama3.2:3b")
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", LangChainDeprecationWarning)
        return Ollama(model=model_name)
