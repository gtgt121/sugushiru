from flask import Flask, Response, request, jsonify
import os
import time
from flask_cors import CORS
import json
from google.cloud import firestore
import firebase_admin
from firebase_admin import credentials, firestore
import logging 
import aiohttp
import asyncio
import ssl
from supabase import create_client, Client


app = Flask(__name__)
CORS(app)  # これを追加してCORSを許可


# Supabaseの初期化
supabase_url = os.environ.get('SUPABASE_URL')
supabase_key = os.environ.get('SUPABASE_KEY')
supabase: Client = create_client(supabase_url, supabase_key)

# DifyのAPIキーとURLを環境変数から取得
dify_api_key = os.environ.get('DIFY_API_KEY')
dify_url = os.environ.get('DIFY_URL', 'https://api.dify.ai/v1/chat-messages')

async def send_request_to_dify(query: str, user: str, conversation_id: str = None):
    try:
        logging.info(f"Using dify_url: {dify_url}")
        
        if not dify_url or not dify_url.startswith('http'):
            logging.error("Invalid Dify URL format")
            yield json.dumps({"error": "Invalid Dify URL format"})
            return
    except Exception as e:
        logging.error(f"Unable to retrieve settings: {e}")
        yield json.dumps({"error": "Failed to retrieve settings"})
        return 

    headers = {
        'Authorization': f'Bearer {dify_api_key}',
        'Content-Type': 'application/json'
    }

    # Difyへのリクエストデータ
    payload = {
        'inputs': {},
        'query': query,
        'response_mode': 'streaming',
        'user': user,
    }
    
    # 会話IDがある場合は追加
    if conversation_id:
        payload['conversation_id'] = conversation_id
        logging.info(f"Continuing conversation with ID: {conversation_id}")

    ssl_context = ssl.create_default_context()
    ssl_context.check_hostname = False
    ssl_context.verify_mode = ssl.CERT_NONE

    async with aiohttp.ClientSession(connector=aiohttp.TCPConnector(ssl=ssl_context)) as session:
        async with session.post(dify_url, headers=headers, json=payload) as response:
            answer = ""
            response_conversation_id = None
            
            async for line in response.content.iter_any():
                line_text = line.decode('utf-8').strip()
                logging.info(f"Raw Response: {line_text}")

                if not line_text:
                    continue

                if line_text.startswith('data:'):
                    line_text = line_text[5:].strip()

                for json_str in line_text.split('\n'):
                    if not json_str:
                        continue

                    try:
                        if json_str.startswith('data:'):
                            json_str = json_str[5:].strip()

                        json_data = json.loads(json_str)
                        logging.info(f"Parsed JSON: {json_data}")

                        # 会話IDを取得（あれば）
                        if 'conversation_id' in json_data and not response_conversation_id:
                            response_conversation_id = json_data['conversation_id']
                            # 会話IDを応答に含める
                            json_data['conversation_id'] = response_conversation_id

                        if 'event' in json_data and json_data['event'] in ["answer", "message_end"]:
                            # message_endイベントでも会話IDを含める
                            if json_data['event'] == "message_end" and response_conversation_id:
                                json_data['conversation_id'] = response_conversation_id
                            continue

                        if 'answer' in json_data:
                            answer += json_data['answer']

                        yield json.dumps(json_data)
                    except json.JSONDecodeError as e:
                        logging.warning(f"Invalid JSON: {json_str} - Error: {str(e)}")
                        yield json.dumps({"error": "Invalid JSON", "details": json_str})

            # 会話終了時に会話IDを含める
            end_message = {"event": "message_end"}
            if response_conversation_id:
                end_message["conversation_id"] = response_conversation_id
            yield json.dumps(end_message)

@app.route("/streaming/ask", methods=["POST"])
def ask_stream():
    data = request.get_json()
    query = data.get('query', '')
    user = data.get('user', '')
    doc_id = data.get('doc_id', '')  # documentIdを追加

    if not user:
        return Response(json.dumps({"error": "User parameter is required"}), status=400, mimetype='application/json')

    # doc_idが指定されている場合は、transcriptionを取得
    if doc_id:
        try:
            transcriptions = []
            # conversion_result_controlドキュメントからfinal_documentsを取得
            control_doc = supabase.table('conversion_result_control').select('*').eq('id', doc_id).execute()
            if control_doc.data:
                data = control_doc.data[0]
                if data and 'final_documents' in data:
                    # 全てのfinal_document_idを取得
                    docs_map = data['final_documents']
                    doc_ids = []
                    for key, value in docs_map.items():
                        if key.startswith('final_document') and key.endswith('_id') and value:
                            doc_ids.append(value)
                    
                    # 各ドキュメントからtranscription_part1を取得
                    for doc_id in doc_ids:
                        doc = supabase.table('conversion_result').select('*').eq('id', doc_id).execute()
                        if doc.data:
                            doc_data = doc.data[0]
                            if doc_data and 'transcription_part1' in doc_data and doc_data['transcription_part1']:
                                transcriptions.append(doc_data['transcription_part1'])
                    
                    # 全てのtranscriptionを結合してqueryに追加
                    if transcriptions:
                        combined_text = "\n\n--- 次の文書 ---\n\n".join(transcriptions)
                        query = f"以下の文字起こしに関する質問です: \n\n{combined_text}\n\n質問: {query}"
        except Exception as e:
            logging.error(f"Error fetching transcriptions: {e}")

    async def event_generator():
        async for data in send_request_to_dify(query, user):
            yield f"data: {data}\n\n"

    # 非同期ジェネレーターを同期ジェネレーターに変換
    def sync_event_generator():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            async_gen = event_generator()
            while True:
                try:
                    data = loop.run_until_complete(async_gen.__anext__())
                    yield data
                except StopAsyncIteration:
                    break
        finally:
            loop.close()

    return Response(sync_event_generator(), mimetype='text/event-stream')

@app.route("/debug/settings", methods=["GET"])
def debug_settings():
    try:
        # Supabaseから設定を取得
        response = supabase.table('settings').select('*').eq('name', 'dify_streaming_QA').execute()
        data = response.data[0] if response.data else {}
        # パスワードなど機密情報はマスクする
        if 'dify_api_key' in data:
            data['dify_api_key'] = data['dify_api_key'][:5] + '...'
        return Response(json.dumps(data), mimetype='application/json')
    except Exception as e:
        return Response(json.dumps({"error": str(e)}), mimetype='application/json')

# 思考プロセス用のエンドポイントを追加
@app.route("/streaming/thinking", methods=["GET"])
def thinking_stream():
    query = request.args.get('query', '')
    user = request.args.get('user', '')

    if not user:
        return Response(json.dumps({"error": "User parameter is required"}), status=400, mimetype='application/json')

    async def event_generator():
        async for data in send_thinking_to_dify(query, user):
            yield f"data: {data}\n\n"

    # 非同期ジェネレーターを同期ジェネレーターに変換
    def sync_event_generator():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            async_gen = event_generator()
            while True:
                try:
                    data = loop.run_until_complete(async_gen.__anext__())
                    yield data
                except StopAsyncIteration:
                    break
        finally:
            loop.close()

    return Response(sync_event_generator(), mimetype='text/event-stream')

# 思考プロセス用のDify API呼び出し関数
async def send_thinking_to_dify(query: str, user: str):
    try:
        # Supabaseから設定を取得
        response = supabase.table('settings').select('*').eq('name', 'setting_QA_thinking').execute()
        data = response.data[0] if response.data else {}
        dify_url = data.get('dify_url', 'https://api.dify.ai/v1/chat-messages')
        
        # URLが取得できているかログに出力
        logging.info(f"Using thinking dify_url: {dify_url}")
        
        # URLが正しいか確認するためのデバッグコード
        if not dify_url or not dify_url.startswith('http'):
            logging.error("Invalid Thinking Dify URL format")
            yield json.dumps({"error": "Invalid Thinking Dify URL format"})
            return
    except Exception as e:
        logging.error(f"Unable to retrieve thinking settings: {e}")
        yield json.dumps({"error": "Failed to retrieve thinking settings"})
        return 

    headers = {
        'Authorization': f'Bearer {dify_api_key}',
        'Content-Type': 'application/json'
    }

    data = {
        'inputs': {},
        'query': f"以下の質問に対する思考プロセスを詳しく示してください: {query}",
        'response_mode': 'streaming',
        'user': f"{user}_thinking",
    }

    ssl_context = ssl.create_default_context()
    ssl_context.check_hostname = False
    ssl_context.verify_mode = ssl.CERT_NONE

    async with aiohttp.ClientSession(connector=aiohttp.TCPConnector(ssl=ssl_context)) as session:
        async with session.post(dify_url, headers=headers, json=data) as response:
            answer = ""
            async for line in response.content.iter_any():
                line_text = line.decode('utf-8').strip()
                logging.info(f"Raw Thinking Response: {line_text}")

                if not line_text:
                    continue

                if line_text.startswith('data:'):
                    line_text = line_text[5:].strip()

                for json_str in line_text.split('\n'):
                    if not json_str:
                        continue

                    try:
                        if json_str.startswith('data:'):
                            json_str = json_str[5:].strip()

                        json_data = json.loads(json_str)
                        logging.info(f"Parsed Thinking JSON: {json_data}")

                        if 'event' in json_data and json_data['event'] in ["answer", "message_end"]:
                            continue

                        if 'answer' in json_data:
                            answer += json_data['answer']

                        yield json.dumps(json_data)
                    except json.JSONDecodeError as e:
                        logging.warning(f"Invalid Thinking JSON: {json_str} - Error: {str(e)}")
                        yield json.dumps({"error": "Invalid JSON", "details": json_str})

    yield json.dumps({"event": "message_end"})

# POSTメソッドを使用するエンドポイントを追加
@app.route("/streaming/ask_post", methods=["POST"])
def ask_stream_post():
    try:
        request_data = request.get_json()
        query = request_data.get('query', '')
        user = request_data.get('user', '')
        doc_id = request_data.get('doc_id', '')  # ドキュメントIDを取得
        conversation_id = request_data.get('conversation_id')  # 会話IDを取得

        if not user:
            return Response(json.dumps({"error": "User parameter is required"}), 
                           status=400, mimetype='application/json')

        # 初回会話時のみtranscriptionを取得 (conversation_idがない場合)
        if doc_id:  # conversation_idがある場合でもtranscriptionを取得
            try:
                transcriptions = []
                # conversion_result_controlドキュメントからfinal_documentsを取得
                control_doc = supabase.table('conversion_result_control').select('*').eq('id', doc_id).execute()
                if control_doc.data:
                    data = control_doc.data[0]
                    if data and 'final_documents' in data:
                        # 全てのfinal_document_idを取得
                        docs_map = data['final_documents']
                        doc_ids = []
                        for key, value in docs_map.items():
                            if key.startswith('final_document') and key.endswith('_id') and value:
                                doc_ids.append(value)
                        
                        # 各ドキュメントからtranscription_part1を取得
                        for doc_id in doc_ids:
                            doc = supabase.table('conversion_result').select('*').eq('id', doc_id).execute()
                            if doc.data:
                                doc_data = doc.data[0]
                                if doc_data and 'transcription_part1' in doc_data and doc_data['transcription_part1']:
                                    transcriptions.append(doc_data['transcription_part1'])
                        
                        # 全てのtranscriptionを結合してqueryに追加
                        if transcriptions:
                            combined_text = "\n\n--- 次の文書 ---\n\n".join(transcriptions)
                            query = f"以下の文字起こしに関する質問です: \n\n{combined_text}\n\n質問: {query}"
            except Exception as e:
                logging.error(f"Error fetching transcriptions: {e}")

        async def event_generator():
            async for data in send_request_to_dify(query, user, conversation_id):
                yield f"data: {data}\n\n"

        # 非同期ジェネレーターを同期ジェネレーターに変換
        def sync_event_generator():
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                async_gen = event_generator()
                while True:
                    try:
                        data = loop.run_until_complete(async_gen.__anext__())
                        yield data
                    except StopAsyncIteration:
                        break
            finally:
                loop.close()

        return Response(sync_event_generator(), mimetype='text/event-stream')
    except Exception as e:
        logging.error(f"Error in ask_stream_post: {e}")
        return Response(json.dumps({"error": str(e)}), status=500, mimetype='application/json')

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8080))
    app.run(host='0.0.0.0', port=port)


