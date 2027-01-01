from ..state import State
from app.config import app_config
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import ChatPromptTemplate

IS_VALID_QUESTION_PROMPT="""Hãy giúp tôi phân loại xem câu hỏi có hợp lệ không ? 
Câu hỏi hợp lệ nếu nó là câu hỏi liên quan tới các chủ đề sau:
- Thông tin, chính sách, quy định, hoặc các tài liệu liên quan khác của đại học
- Thông tin của sinh viên (người hỏi) như là tên, ngành, khóa, điểm GPA,...
- Câu chào hỏi, giới thiệu,... 

Những câu hỏi không hợp lệ: 
- Những câu hỏi không liên quan tới những thứ mà tôi đã liệt kê ở trên.
- Các chủ đề nhạy cảm
- Câu hỏi trực tiếp về bài tập hay lý thuyết của các môn học,... 

Trả về 1 nếu câu hỏi là hợp lệ và 0 nếu câu hỏi không hợp lệ
"""

is_valid_question_prompt = ChatPromptTemplate.from_messages([
    ("system", IS_VALID_QUESTION_PROMPT),
    ("human", "{question}")
])

llm = ChatGoogleGenerativeAI(model=app_config.agent_config.question_validation_model)
is_valid_question_chain = is_valid_question_prompt | llm

def is_valid_question(state: State) -> bool:        
    result = is_valid_question_chain.invoke({
        "question" : state["question"]
    })
    if(result.content[0]["text"] == "1"):
        return True
    else:
        return False
    
def handle_invalid_question(_state: State) -> State:        
    return {
        "answer" : "Xin lỗi bạn, tôi chỉ có thể hỗ trợ trả lời các câu hỏi liên quan tới các quy định, chính sách, hoặc các tài liệu liên quan khác của đại học Bách Khoa Hà Nội."
    }