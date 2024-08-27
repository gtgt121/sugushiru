import os
import requests
from flask import Flask, jsonify, request
import firebase_admin
from firebase_admin import credentials, storage, firestore
import uuid
import logging


app = Flask(__name__)


# サービスアカウントキーのパスを環境変数から取得
service_account_key_path = os.getenv('GOOGLE_APPLICATION_CREDENTIALS')
if not service_account_key_path:
    raise ValueError("GOOGLE_APPLICATION_CREDENTIALSが設定されていません。環境変数を確認してください。")

# ログ設定
logging.basicConfig(level=logging.DEBUG, handlers=[logging.StreamHandler()])


# Dify APIキーの設定
dify_api_key = os.getenv("DIFY_API_KEY")
if not dify_api_key:
    raise ValueError("DIFY_API_KEYが設定されていません。環境変数を確認してください。")

# Firebaseの初期化
cred = credentials.Certificate(service_account_key_path)
firebase_admin.initialize_app(cred, {
    'storageBucket': 'whisperapi-ccf44.appspot.com'
})
bucket = storage.bucket()
db = firestore.client()

def save_image_to_firebase(image_url, profile_image_url):
    try:
        response = requests.get(image_url)
        response.raise_for_status()
        blob = bucket.blob(profile_image_url)
        blob.upload_from_string(response.content, content_type='image/png')
        logging.info(f"画像がFirebaseに保存されました: {profile_image_url}")
        # GCRのログに反映
        logging.info(f"GCRログ: 画像が生成されました - URL: {blob.public_url}")
        return blob.public_url
    except requests.exceptions.HTTPError as http_err:
        logging.error(f"HTTPエラーが発生しました: {http_err}")
    except Exception as err:
        logging.error(f"その他のエラーが発生しました: {err}")

def save_metadata_to_firestore(image_url, context, customer_id):
    try:
        doc_ref = db.collection('customers').document(str(customer_id))
        doc_ref.set({
            'profile_image_url': image_url,
        }, merge=True)
        logging.info(f"画像メタデータがFirestoreに保存されました: {doc_ref.id}")
    except Exception as err:
        logging.error(f"Firestoreへの保存中にエラーが発生しました: {err}")

def send_hello(api_key, context, message, customer_id):
    url = "http://34.106.181.57/v1/workflows/run"
    headers = {
        'Authorization': f'Bearer {api_key}',
        'Content-Type': 'application/json'
    }
    data = {
        'message': message,
        'user': 'example_user',
        'inputs': {
            'context': context
        },
        'query': context
    }

    logging.info(f"送信データ: {data}")

    try:
        response = requests.post(url, headers=headers, json=data)
        response.raise_for_status()
        response_json = response.json()
        logging.info(f"APIレスポンス: {response_json}")
        
        outputs = response_json.get('data', {}).get('outputs', None)
        if outputs:
            image_url = outputs.get('images', [])[0].get('url', None)
            if image_url:
                if not image_url.startswith("http"):
                    image_url = f"http://34.106.181.57{image_url}"
                unique_id = uuid.uuid4()
                profile_image_url = f'customer_icons/generated_image_{unique_id}.png'
                public_url = save_image_to_firebase(image_url, profile_image_url)
                save_metadata_to_firestore(public_url, context, customer_id)
                logging.info(f"生成された画像のURL: {public_url}")
                # GCRのログに反映
                logging.info(f"GCRログ: 生成された画像のURL - {public_url}")
                return {"profile_image_url": public_url}
            else:
                logging.error("画像URLが見つかりませんでした。")
                return {"error": "画像URLが見つかりませんでした。"}
        else:
            logging.error("APIレスポンスにoutputsが含まれていません。")
            return {"error": "APIレスポンスにoutputsが含まれていません。"}
    except requests.exceptions.HTTPError as http_err:
        logging.error(f"HTTPエラーが発生しました: {http_err}\nレスポンス内容: {response.text}")
        return {"error": "HTTPエラーが発生しました。"}
    except requests.exceptions.RequestException as req_err:
        logging.error(f"リクエストエラーが発生しました: {req_err}")
        return {"error": "リクエストエラーが発生しました。"}
    except Exception as err:
        logging.error(f"その他のエラーが発生しました: {err}")
        return {"error": "その他のエラーが発生しました。"}

@app.route('/send_hello', methods=['GET'])
def send_hello_route():
    context = request.args.get("context") 
    customer_id = request.args.get("customer_id")
    message = request.args.get("message")  
    response = send_hello(dify_api_key, context, message, customer_id)
    if "profile_image_url" in response:
        profile_image_url = response["profile_image_url"]
        return f'<img src="{profile_image_url}" alt="Generated Image">'
    else:
        return jsonify(response)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 8081)))