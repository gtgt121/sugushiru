import asyncio
import websockets
import json
import logging
import requests
import os
import aiohttp
import pdfplumber
import pytesseract
from PIL import Image
from docx import Document
from google.cloud import firestore
import firebase_admin
from firebase_admin import credentials, firestore
import base64

# Logging setup
logging.basicConfig(level=logging.INFO)

# Firebase authentication
service_account_key = os.environ.get('FIREBASE_SERVICE_ACCOUNT')
service_account_info = json.loads(service_account_key)

# Environment setting
environment = 'development'

# Firebase configuration
firebase_config = {
    'storageBucket': 'meeting-review2.appspot.com',
    'databaseURL': 'https://meeting-review2-default-rtdb.firebaseio.com/'
} if environment == 'development' else {
    'storageBucket': 'whisperapi-ccf44.appspot.com',
    'databaseURL': 'https://whisperapi-ccf44-default-rtdb.asia-southeast1.firebasedatabase.app/'
}

# Firebase initialization
cred = credentials.Certificate(service_account_info)
default_app = firebase_admin.initialize_app(cred, firebase_config)

try:
    db = firestore.client()
    logging.info("Firestore initialized successfully.")
except Exception as e:
    logging.error(f"Error initializing Firestore: {e}")

# WebSocket clients
clients = {}

MAX_MESSAGE_SIZE = 2**20  # 1MB

async def extract_text_from_file(file_path):
    if file_path.endswith('.pdf'):
        with pdfplumber.open(file_path) as pdf:
            text = ''.join(page.extract_text() for page in pdf.pages)
    elif file_path.endswith('.docx'):
        doc = Document(file_path)
        text = '\n'.join(paragraph.text for paragraph in doc.paragraphs)
    elif file_path.endswith(('.png', '.jpg', '.jpeg')):
        image = Image.open(file_path)
        text = pytesseract.image_to_string(image, lang='jpn')
    else:
        text = ""
    return text


async def send_request(user, message="", file_path=None):
    try:
        data = db.collection('settings').document('dify_streaming_QA').get().to_dict()
        logging.info(f"Retrieved document: {data}")
        dify_url = data.get('dify_api_url') 
        dify_api_key = data.get('dify_api')
    except Exception as e:
        logging.error(f"Unable to retrieve settings: {e}")
        yield None
        return 

   
    if file_path:
        file_text = await extract_text_from_file(file_path)
        if file_text:
            message = (message or "") + f"\n{file_text}"

    headers = {
        'Authorization': f'Bearer {dify_api_key}',
        'Content-Type': 'application/json'
    }
    data = {
        'inputs': {},
        'query': message,
        'response_mode': 'streaming',
        'user': user,
    }
    async with aiohttp.ClientSession() as session:
        async with session.post(dify_url, headers=headers, json=data) as response:
            async for line in response.content:
                if line:
                    clean_line = line.decode('utf-8').strip()
                    if clean_line.startswith('data:'):
                        clean_line = clean_line[5:].strip()
                        try:
                            json_data = json.loads(clean_line)
                            yield json_data
                        except json.JSONDecodeError:
                            logging.warning(f"Received invalid JSON: {clean_line}")
                            yield {"error": "Invalid JSON", "details": clean_line}

async def handle_client(websocket):
    user = None
    try:
        async for message in websocket:
            if len(message) > MAX_MESSAGE_SIZE:
                await websocket.send(json.dumps({"error": "Message size exceeds limit of 1MB"}))
                continue

            data = json.loads(message)
            user = data.get('user')
            message_text = data.get('message')
            customer_id = data.get('customerId')  # customerIdを取得
            file_bytes = data.get('file_bytes')
            file_name = data.get('file_name')

            # Firestoreからtranscriptionを取得
            transcription = ""
            if customer_id and user:
                try:
                    customer_doc = db.collection('customers').document(customer_id).get()
                    if customer_doc.exists:
                        customer_data = customer_doc.to_dict()
                        if customer_data.get('user') == user:  # userIdが一致するか確認
                            transcription = customer_data.get('transcription_part1', '')
                except Exception as e:
                    logging.error(f"Error retrieving transcription: {e}")

            if user and (message_text or file_bytes or transcription):
                clients[user] = websocket
                if file_bytes:
                    file_data = base64.b64decode(file_bytes)
                    file_path = None
                    with open(file_name, 'wb') as f:
                        f.write(file_data)
                    file_text = await extract_text_from_file(file_name)
                    message_text = (message_text or "") + f"\n{file_text}"
                else:
                    file_path = None

                # transcriptionをmessage_textに追加
                if transcription:
                    message_text = (message_text or "") + f"\n{transcription}"

                async for response in send_request(user, message_text, file_path):
                    await websocket.send(json.dumps(response))
            else:
                await websocket.send(json.dumps({"error": "Invalid message format"}))
    except websockets.exceptions.ConnectionClosedError as e:
        logging.error(f"Connection closed with error: {e}")
    finally:
        if user and user in clients:
            del clients[user]
async def main():
    server = await websockets.serve(handle_client, "localhost", 8766, max_size=MAX_MESSAGE_SIZE)
    await server.wait_closed()

if __name__ == "__main__":
    asyncio.run(main())