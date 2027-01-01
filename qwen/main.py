import os
import uvicorn
import logging

def main():
    logging.basicConfig(
        level="DEBUG",
        format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
        filename="app.log"
    )
    
    uvicorn.run(
        app="server:app",
        host=os.getenv("HOST"),
        port=os.getenv("PORT"),
        reload=True
    )


if __name__ == "__main__":
    main()