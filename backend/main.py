import argparse

import uvicorn
from dotenv import load_dotenv

from app.api.user_api import UserApi
from app.services.embedding import Embedding
from app.services.load_docs import LoadDocs
from app.services.rag_query import query_rag
from app.services.split_docs import SplitDocs


def main():
    load_dotenv()

    parser = argparse.ArgumentParser()
    parser.add_argument("query_text", nargs="?", type=str, help="The query text.")
    parser.add_argument(
        "--ingest",
        action="store_true",
        help="Load PDFs, split them, and add missing chunks to Chroma.",
    )
    parser.add_argument(
        "--host",
        default="0.0.0.0",
        help="API host to bind when starting the server.",
    )
    parser.add_argument(
        "--port",
        default=8000,
        type=int,
        help="API port to bind when starting the server.",
    )
    args = parser.parse_args()

    if args.ingest:
        ingest_documents()
        if not args.query_text:
            return

    if args.query_text:
        result = query_rag(args.query_text)
        print(f"Response: {result['answer']}\nSources: {result['sources']}")
        return

    app = UserApi().get_app()
    uvicorn.run(app, host=args.host, port=args.port)


def ingest_documents():
    documents = LoadDocs().load_documents()
    split_documents = SplitDocs().split_documents(documents)
    Embedding().add_to_chroma(split_documents)


if __name__ == "__main__":
    main()
