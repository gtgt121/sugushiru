import requests

def post_to_flask(context):
    url = "https://d623-dalleimage-wwpoi3i3xa-an.a.run.app/send_hello"
    params = {'context': context,
              'customer_id': 's2M1FHdfEppkr3Xk3XPG'
              }
    
    try:
        response = requests.get(url, params=params)
        response.raise_for_status()
        print(f"レスポンス: {response.text}")
    except requests.exceptions.HTTPError as http_err:
        print(f"HTTPエラーが発生しました: {http_err}\nレスポンス内容: {response.text}")
        print(f"リクエストURL: {response.url}")
    except Exception as err:
        print(f"その他のエラーが発生しました: {err}")
        # エラー内容を詳しく表示するために、レスポンス内容を追加
        if hasattr(err, 'response') and err.response is not None:
            print(f"レスポンス内容: {err.response.text}")

if __name__ == "__main__":
    context = input("コンテキストを入力してください:")
    post_to_flask(context)