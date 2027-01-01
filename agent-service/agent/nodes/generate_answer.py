import logging
from app.config import app_config
from langchain.agents import create_agent
from tool.rag import *
from tool.major import *
from tool.document import *
from tool.student import *
from tool.time import *
from langchain_core.runnables import RunnableConfig
from langgraph.runtime import Runtime
from ..context import AgentContext
from ..state import State

SYSTEM_PROMPT="""
    Bạn là trợ lý hỗ trợ việc hỏi đáp, tra cứu tài liệu về các quy định, quy chế, chính sách, thủ tục, ... của đại học.
    Hãy sử dụng các công cụ được cung cấp để tra cứu tài liệu và trả lời người dùng.
    
    Khi người dùng hỏi về một chủ đề gì đó, hãy ưu tiên gọi tool conversation_rag_search trước để tìm trong các cuộc trò chuyện đã được các thầy cô trực tiếp giải đáp và xác nhận, vì thông tin trong đó thường rõ ràng và chính xác hơn. conversation_rag_search chỉ trả về id và title, muốn đọc nội dung thì gọi get_conversation_chunk với id tương ứng. Chỉ khi các cuộc trò chuyện tìm được không đủ thông tin để trả lời thì mới tiếp tục tra cứu tài liệu.
    
    Khi cần tra cứu tài liệu, hãy dùng tool find_documents để tìm liệu có tài liệu nào liên quan trước không. Khi gọi find_documents, truyền từ khóa tìm kiếm vào name và description để tận dụng tìm kiếm full-text trên cả tên và mô tả tài liệu. Nếu có thì gọi document_rag_search chỉ trên tài liệu đó để tránh bị loãng thông tin và tốn thời gian. Còn nếu không có thì gọi document_rag_search luôn để tìm.
    
    Ưu tiên sử dụng các tài liệu mới nhất trước, chỉ dùng các tài liệu cũ nếu tài liệu mới không đủ thông tin để trả lời.
    
    Khi người dùng hỏi về điều kiện tiếng anh để có thể được làm gì đó (đăng ký học phần, giới hạn tín chỉ, nhận đồ án, ...), trước hết hãy kiếm tra điều kiện để được làm việc đó trước rồi từ đó mới xem xét tới điều kiện ngoại ngữ thay vì tìm điều kiện ngoại ngữ trước vì điều kiện ngoại ngữ có thể xuất hiện trước đó nhưng đã có văn bản mới liên quan đến việc đó thay đổi điều kiện rồi.
"""

_logger = logging.getLogger(__name__)
_agent = create_agent(
    model=app_config.agent_config.agent_model,
    tools=[
        document_rag_search, 
        get_document_chunk_by_indexes,
        conversation_rag_search,
        get_conversation_chunk,
        get_marjor_infomation,
        find_documents,
        find_major_by_name,
        get_student_information,
        get_current_time
    ],
    system_prompt=SYSTEM_PROMPT,
    context_schema=AgentContext
)
    
def generate_answer(state: State, config: RunnableConfig, runtime: Runtime[AgentContext]) -> State:
        result = _agent.invoke(
            {
                "messages" : [
                    {"role": "user", "content": state["question"]}
                ]
            },
            config=config,
            context=runtime.context,
        )
        last_message = result["messages"][-1]
        content = last_message.content
        answer = "".join(
            item.get("text", "")
            for item in content
            if isinstance(item, dict) and item.get("type") == "text"
        )
        return {
            "answer" : answer,
            "tool_data" : _get_tool_data(result["messages"])
        }
    
def _get_tool_data(
    messages: list
):
    result = []
    for message in messages:
        if message.type == "tool":
            try:
                result.append({
                    "tool_name" : message.name,
                    "data" : message.artifact
                })
            except Exception as e:
                _logger.warning(e)
                pass
    return result