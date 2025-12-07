import boto3
from botocore.config import Config
import os
from dotenv import load_dotenv

# Cargar variables
load_dotenv()

# Configuración del Cliente S3 (Backblaze)
s3_client = boto3.client(
    's3',
    endpoint_url=os.getenv("B2_ENDPOINT_URL"),
    aws_access_key_id=os.getenv("B2_KEY_ID"),
    aws_secret_access_key=os.getenv("B2_APP_KEY"),
    config=Config(signature_version='s3v4')
)

BUCKET_NAME = os.getenv("B2_BUCKET_NAME")

def upload_file(file_obj, object_name):
    """Sube un archivo privado a la nube"""
    try:
        s3_client.upload_fileobj(file_obj, BUCKET_NAME, object_name)
        return True
    except Exception as e:
        print(f"Error subiendo archivo: {e}")
        return False

def generate_presigned_url(object_name, expiration=3600):
    """Genera un link temporal de 1 hora para ver la foto"""
    try:
        response = s3_client.generate_presigned_url(
            'get_object',
            Params={'Bucket': BUCKET_NAME, 'Key': object_name},
            ExpiresIn=expiration
        )
        return response
    except Exception as e:
        print(f"Error generando URL: {e}")
        return None