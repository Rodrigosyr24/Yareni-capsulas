from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
import uuid
import os
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware # <--- AGREGA ESTE IMPORT
from typing import List
from datetime import datetime
from fastapi_mail import FastMail, MessageSchema, ConnectionConfig, MessageType
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from database import engine, SessionLocal
import models, schemas, storage # Importamos storage para subir archivos

# 1. Cargar configuración segura desde .env
load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = os.getenv("ALGORITHM")
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# Crear tablas si no existen
models.Base.metadata.create_all(bind=engine)

app = FastAPI()

# Función para enviar correo de notificación
def send_notification_email(to_email: str, author_name: str, memory_title: str):
    try:
        # Credenciales desde variables de entorno
        smtp_user = os.getenv("MAIL_USERNAME")
        smtp_pass = os.getenv("MAIL_PASSWORD")
        smtp_server = os.getenv("MAIL_SERVER", "smtp.gmail.com")
        smtp_port = int(os.getenv("MAIL_PORT", 587))

        if not smtp_user or not smtp_pass:
            print("⚠️ No hay credenciales de correo configuradas.")
            return

        # Configurar mensaje
        msg = MIMEMultipart()
        msg['From'] = f"Cápsula del Tiempo <{smtp_user}>"
        msg['To'] = to_email
        msg['Subject'] = f"✨ ¡{author_name} dejó un nuevo recuerdo!"

        body = f"""
        <html>
            <body style="font-family: Arial, sans-serif; text-align: center; color: #333;">
                <div style="background-color: #fdf2f8; padding: 20px; border-radius: 10px;">
                    <h1 style="color: #ec4899;">¡Tienes un nuevo mensaje! 💌</h1>
                    <p style="font-size: 16px;">Hola,</p>
                    <p style="font-size: 18px;"><strong>{author_name}</strong> acaba de guardar un nuevo recuerdo en la cápsula:</p>
                    <h2 style="background-color: white; padding: 10px; border-radius: 5px; display: inline-block;">"{memory_title}"</h2>
                    <br><br>
                    <a href="https://yareni-capsulas.vercel.app" style="background-color: #ec4899; color: white; padding: 10px 20px; text-decoration: none; border-radius: 20px; font-weight: bold;">Ver Recuerdo Ahora</a>
                    <br><br>
                    <p style="font-size: 12px; color: #888;">Entra para ver cuándo se desbloquea.</p>
                </div>
            </body>
        </html>
        """
        msg.attach(MIMEText(body, 'html'))

        # Enviar
        server = smtplib.SMTP(smtp_server, smtp_port)
        server.starttls()
        server.login(smtp_user, smtp_pass)
        server.sendmail(smtp_user, to_email, msg.as_string())
        server.quit()
        print(f"📧 Correo enviado a {to_email}")

    except Exception as e:
        print(f"❌ Error enviando correo: {e}")

# 👇 PEGA ESTO JUSTO AQUÍ
origins = [
    "http://localhost",
    "http://localhost:8000",
    "http://127.0.0.1:5500", # Puerto común de Live Server
    "*" # ⚠️ Esto permite a CUALQUIERA entrar (Úsalo solo para desarrollo local)
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Permite todo por ahora para no batallar
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# 👆 FIN DEL BLOQUE

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# --- FUNCIONES DE SEGURIDAD ---
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

# --- Función para obtener el usuario actual desde el Token ---
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="No se pudo validar las credenciales",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise credentials_exception
    return user
# --- ENDPOINTS ---

@app.post("/register", response_model=schemas.UserResponse)
def register_user(user_data: schemas.UserCreate, db: Session = Depends(get_db)):
    # Verificar si existe
    if db.query(models.User).filter(models.User.email == user_data.email).first():
        raise HTTPException(status_code=400, detail="Email ya registrado")

    # Lógica de Cápsula
    capsule_id = None
    role = "owner"
    if user_data.invite_code:
        capsule = db.query(models.Capsule).filter(models.Capsule.invite_code == user_data.invite_code).first()
        if not capsule: raise HTTPException(status_code=404, detail="Código inválido")
        capsule_id = capsule.id
        role = "partner"
    else:
        new_code = str(uuid.uuid4())[:8].upper()
        new_capsule = models.Capsule(invite_code=new_code)
        db.add(new_capsule)
        db.commit()
        db.refresh(new_capsule)
        capsule_id = new_capsule.id

    # Guardar Usuario
    new_user = models.User(
        name=user_data.name,
        email=user_data.email,
        hashed_password=pwd_context.hash(user_data.password),
        role=role,
        capsule_id=capsule_id
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@app.post("/login", response_model=schemas.Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales incorrectas",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = create_access_token(data={"sub": user.email})
    return {"access_token": access_token, "token_type": "bearer"}

# 🚀 NUEVO ENDPOINT: Subida de Archivos a Backblaze
@app.post("/upload")
def upload_memory(file: UploadFile = File(...), db: Session = Depends(get_db)):
    # 1. Nombre único para el archivo
    file_extension = file.filename.split(".")[-1]
    unique_filename = f"{uuid.uuid4()}.{file_extension}"
    
    # 2. Subir a la nube
    success = storage.upload_file(file.file, unique_filename)
    
    if not success:
        raise HTTPException(status_code=500, detail="Error al subir a la nube")
    
    # 3. Generar link para verlo
    temp_url = storage.generate_presigned_url(unique_filename)
    
    return {
        "filename": unique_filename,
        "message": "¡Subido con éxito a Backblaze!",
        "preview_url": temp_url
    }

# 🚀 ENDPOINT: OBTENER MEMORIAS (EL GUARDIÁN DEL TIEMPO ⏳)
@app.get("/memories", response_model=List[schemas.MemoryResponse])
def get_my_memories(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user.capsule_id:
        return []
        
    memories = db.query(models.Memory).filter(models.Memory.capsule_id == current_user.capsule_id).all()
    
    results = []
    # Obtenemos la hora actual en UTC (Mismo horario que usa Backblaze y Postgres)
    now = datetime.utcnow().replace(tzinfo=None) # Quitamos info de zona para comparar simple

    for mem in memories:
        is_locked = False
        
        # --- LÓGICA DE SEGURIDAD ---
        if mem.unlock_date:
            # Normalizamos la fecha de la DB para poder compararla
            unlock_check = mem.unlock_date.replace(tzinfo=None)
            if unlock_check > now:
                is_locked = True
        
        final_url = ""
        description_text = mem.description
        
        if not is_locked:
            # ✅ ABIERTO: Generamos el link real de Backblaze
            if mem.file_url:
                final_url = storage.generate_presigned_url(mem.file_url)
        else:
            # 🔒 CERRADO: Ocultamos el mensaje y NO generamos link
            description_text = "🔒 Mensaje oculto hasta la fecha..."
            final_url = "" # ¡Link vacío! Imposible ver la foto

        # Empaquetamos para enviar al Frontend
        mem_response = schemas.MemoryResponse(
            id=mem.id,
            title=mem.title,
            description=description_text,
            file_type=mem.file_type,
            file_url=final_url # Será "" si está bloqueado
        )
        results.append(mem_response)
        
    return results

# 🚀 ENDPOINT: GUARDAR MEMORIA (Con Notificación y Soporte de Links)
@app.post("/memories", response_model=schemas.MemoryResponse)
def create_memory(mem_data: schemas.MemoryCreate, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    
    if not current_user.capsule_id:
        raise HTTPException(status_code=400, detail="El usuario no tiene cápsula asignada")

    # 1. Convertir fecha de texto (ISO) a fecha real de Python
    unlock_dt = None
    if mem_data.unlock_date:
        try:
            unlock_dt = datetime.fromisoformat(mem_data.unlock_date.replace('Z', '+00:00'))
        except ValueError:
            unlock_dt = None 

    # 2. Crear el objeto para la Base de Datos
    new_memory = models.Memory(
        title=mem_data.title,
        description=mem_data.content,
        file_type=mem_data.type,
        file_url=mem_data.file_filename, 
        capsule_id=current_user.capsule_id,
        unlock_date=unlock_dt,
    )
    
    db.add(new_memory)
    db.commit()
    db.refresh(new_memory)

    # ---------------------------------------------------------
    # 🔔 NUEVO: SISTEMA DE NOTIFICACIONES POR CORREO
    # ---------------------------------------------------------
    try:
        # Buscamos a TODOS los usuarios de ESTA cápsula
        capsule_users = db.query(models.User).filter(models.User.capsule_id == current_user.capsule_id).all()
        
        for u in capsule_users:
            # Si el usuario NO soy yo (es decir, es mi pareja), le enviamos correo
            if u.email != current_user.email:
                print(f"📩 Intentando notificar a: {u.email}")
                send_notification_email(u.email, current_user.name, new_memory.title)
    except Exception as e:
        print(f"⚠️ Error en el sistema de notificación: {e}")
    # ---------------------------------------------------------
    
    # 3. Generar URL (Con corrección para Links de Spotify/Youtube)
    signed_url = ""
    if new_memory.file_url:
        # Si es un Link (empieza con http), NO lo firmamos con Backblaze
        if new_memory.file_url.startswith("http"):
            signed_url = new_memory.file_url
        else:
            # Si es un archivo, generamos la firma segura
            signed_url = storage.generate_presigned_url(new_memory.file_url)

    return schemas.MemoryResponse(
        id=new_memory.id,
        title=new_memory.title,
        description=new_memory.description,
        file_type=new_memory.file_type,
        file_url=signed_url or ""
    )

# 🚀 ENDPOINT: BORRAR MEMORIA
@app.delete("/memories/{memory_id}")
def delete_memory(memory_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Buscar la memoria
    memory = db.query(models.Memory).filter(models.Memory.id == memory_id).first()
    
    if not memory:
        raise HTTPException(status_code=404, detail="Memoria no encontrada")
        
    # Verificar que pertenezca a SU cápsula (Seguridad)
    if memory.capsule_id != current_user.capsule_id:
        raise HTTPException(status_code=403, detail="No puedes borrar recuerdos ajenos")
        
    db.delete(memory)
    db.commit()
    return {"message": "Recuerdo eliminado"}


# ---------------------------------------------------------
# 📧 CONFIGURACIÓN DE EMAIL
# ---------------------------------------------------------
mail_conf = ConnectionConfig(
    MAIL_USERNAME = os.getenv("MAIL_USERNAME"),
    MAIL_PASSWORD = os.getenv("MAIL_PASSWORD"),
    MAIL_FROM = os.getenv("MAIL_FROM"),
    MAIL_PORT = 587,
    MAIL_SERVER = "smtp.gmail.com",
    MAIL_STARTTLS = True,
    MAIL_SSL_TLS = False,
    USE_CREDENTIALS = True,
    VALIDATE_CERTS = True
)

# 1. PEDIR RESETEO (Envía el email)
@app.post("/forgot-password")
async def forgot_password(email_data: schemas.EmailSchema, db: Session = Depends(get_db)):
    # Buscar si el usuario existe
    user = db.query(models.User).filter(models.User.email == email_data.email).first()
    if not user:
        # Retornamos éxito falso por seguridad
        return {"message": "Si el correo existe, te enviamos un link."}

    # Crear token de recuperación (Dura 15 min)
    expire = datetime.utcnow() + timedelta(minutes=15)
    reset_token = jwt.encode({"sub": user.email, "exp": expire, "type": "reset"}, SECRET_KEY, algorithm=ALGORITHM)

    # LINK AL FRONTEND (Asegúrate que el puerto 5500 es donde corre tu web)
    reset_link = f"http://127.0.0.1:5500/reset-password.html?token={reset_token}"

    # Crear el email
    message = MessageSchema(
        subject="Recupera tu contraseña - Cápsula",
        recipients=[user.email],
        body=f"""
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #ec4899;">🔐 Recuperación de Contraseña</h2>
            <p>Hola,</p>
            <p>Recibimos una solicitud para restablecer tu contraseña.</p>
            <p>Haz clic en el siguiente botón para crear una nueva:</p>
            <a href="{reset_link}" style="background-color: #ec4899; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">Restablecer Contraseña</a>
            <p style="font-size: 12px; color: #777; margin-top: 20px;">Este enlace expira en 15 minutos.</p>
        </div>
        """,
        subtype=MessageType.html
    )

    # Enviar
    fm = FastMail(mail_conf)
    await fm.send_message(message)
    return {"message": "Correo enviado"}

# 2. CAMBIAR CONTRASEÑA (Recibe el token y la nueva clave)
@app.post("/reset-password")
async def reset_password_confirm(data: schemas.NewPassword, db: Session = Depends(get_db)):
    try:
        # Decodificar token
        payload = jwt.decode(data.token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
        token_type = payload.get("type")
        
        if email is None or token_type != "reset":
            raise HTTPException(status_code=400, detail="Token inválido")
            
    except JWTError:
        raise HTTPException(status_code=400, detail="El enlace expiró o no es válido")

    # Buscar usuario
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    # Guardar nueva clave encriptada
    user.hashed_password = pwd_context.hash(data.new_password)
    db.commit()
    
    return {"message": "¡Contraseña actualizada con éxito!"}

# 🚀 NUEVO: OBTENER INFO DE LA FAMILIA Y CÓDIGO
@app.get("/capsule-info", response_model=schemas.CapsuleInfo)
def get_capsule_info(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user.capsule_id:
        raise HTTPException(status_code=404, detail="No tienes cápsula")
    
    # 1. Buscar la cápsula para sacar el código
    capsule = db.query(models.Capsule).filter(models.Capsule.id == current_user.capsule_id).first()
    
    # 2. Buscar a TODOS los usuarios de esa cápsula (Familia)
    family_members = db.query(models.User).filter(models.User.capsule_id == current_user.capsule_id).all()
    
    # 3. Sacar solo los nombres en una lista
    names = [member.name for member in family_members]
    
    return {
        "invite_code": capsule.invite_code,
        "members": names
    }


