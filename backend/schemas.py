from pydantic import BaseModel, EmailStr
from typing import Optional, List, Optional

# Datos para recibir (Input)
class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    invite_code: Optional[str] = None

# Datos para responder (Output)
class UserResponse(BaseModel):
    id: int
    email: str
    role: str
    
    class Config:
        from_attributes = True
        

# 👇 Agrega esto al final del archivo
class Token(BaseModel):
    access_token: str
    token_type: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

# 👇 Agrega esto al final de schemas.py
class MemoryResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    file_type: str
    file_url: str # Aquí enviaremos el link temporal de Backblaze
    
    class Config:
        from_attributes = True


# 👇 Agrega esto al final de schemas.py

# Modelo para recibir datos de una nueva memoria
class MemoryCreate(BaseModel):
    title: str
    content: Optional[str] = None
    type: str # 'foto', 'video', 'carta', etc.
    unlock_date: Optional[str] = None # Recibiremos la fecha como texto ISO
    file_filename: Optional[str] = None # El nombre del archivo que subimos a Backblaze
    
    
# 👇 MODELOS PARA RECUPERAR CONTRASEÑA
class EmailSchema(BaseModel):
    email: EmailStr

class NewPassword(BaseModel):
    token: str
    new_password: str
    

class CapsuleInfo(BaseModel):
    invite_code: str
    members: List[str] # Lista de nombres ["Rodrigo", "Yareni"]