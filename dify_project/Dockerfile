# ベースイメージを指定
FROM python:3.8-slim

# 作業ディレクトリを設定
WORKDIR /app


# 必要なパッケージをインストール
COPY requirements.txt requirements.txt
RUN pip install -r requirements.txt

# 必要なファイルをコピー
COPY . .

# サービスアカウントキーをコピー
COPY whisperapi-ccf44-firebase-adminsdk-l3xke-7dd8661167.json /app/whisperapi-ccf44-firebase-adminsdk-l3xke-7dd8661167.json

# 環境変数を設定
ENV GOOGLE_APPLICATION_CREDENTIALS="/app/whisperapi-ccf44-firebase-adminsdk-l3xke-7dd8661167.json"
ENV DIFY_API_KEY=app-vBprPiCpaEIr0NeU8s5gRSdw


# ポートを指定
EXPOSE 8080

# アプリケーションがポート8080でリッスンすることを確認
CMD ["sh", "-c", "python3 -m http.server 8081 & python3 dify_image.py"]