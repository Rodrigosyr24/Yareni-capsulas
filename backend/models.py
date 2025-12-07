from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, DateTime, BigInteger
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base

# ---------------------------------------------------------
# 📦 TABLA: CÁPSULAS (El corazón compartido)
# ---------------------------------------------------------
class Capsule(Base):
    __tablename__ = "capsules"

    id = Column(Integer, primary_key=True, index=True)
    invite_code = Column(String, unique=True, index=True) # El código "AMOR-123"
    
    # Datos de Suscripción (Tu modelo de negocio)
    plan_type = Column(String, default="free")  # 'free', 'premium', 'lifetime'
    months_paid_streak = Column(Integer, default=0) # Para contar los 12 meses
    storage_used_bytes = Column(BigInteger, default=0) # Control de GB
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relaciones (La magia que une todo)
    members = relationship("User", back_populates="capsule")
    memories = relationship("Memory", back_populates="capsule")

# ---------------------------------------------------------
# 👤 TABLA: USUARIOS (Las parejas)
# ---------------------------------------------------------
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String) # ¡Aquí guardaremos la contraseña encriptada!
    role = Column(String, default="owner") # 'owner' (el que paga) o 'partner' (invitado)
    
    # Clave foránea (Link a la cápsula)
    capsule_id = Column(Integer, ForeignKey("capsules.id"))
    
    capsule = relationship("Capsule", back_populates="members")

# ---------------------------------------------------------
# 💌 TABLA: MEMORIAS (Fotos, cartas, videos)
# ---------------------------------------------------------
class Memory(Base):
    __tablename__ = "memories"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String)
    description = Column(String, nullable=True)
    file_url = Column(String) # Link de Backblaze/Uploadcare
    file_type = Column(String) # 'image', 'video', 'pdf'
    file_size = Column(Integer) # Para sumar al límite de espacio
    
    unlock_date = Column(DateTime, nullable=True)
    
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())
    
    capsule_id = Column(Integer, ForeignKey("capsules.id"))
    capsule = relationship("Capsule", back_populates="memories")