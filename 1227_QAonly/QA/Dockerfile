# Dockerfile
FROM python:3.8-slim

# 作業ディレクトリを設定
WORKDIR /app

# 必要なパッケージをインストール
COPY requirements.txt /app/
RUN pip install -r requirements.txt

# アプリケーションのソースコードをコピー
COPY . /app

# ポートを公開
EXPOSE 8080

# アプリケーションを実行
CMD ["python", "main.py"]