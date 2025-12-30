#!/bin/bash

# Script para construir y subir la imagen a Docker Hub (Multi-arquitectura)
# Soporta: linux/amd64, linux/arm64, linux/arm/v7
# Uso: ./deploy-dockerhub.sh <docker-username> [--local]

set -e

if [ -z "$1" ]; then
  echo "❌ Error: Debes proporcionar tu usuario de Docker Hub"
  echo "Uso: ./deploy-dockerhub.sh <docker-username> [--local]"
  echo ""
  echo "Opciones:"
  echo "  --local   Construir solo para la arquitectura local (sin multi-arch)"
  exit 1
fi

DOCKER_USERNAME=$1
IMAGE_NAME="bun-ai-api"
VERSION=$(date +%Y.%m.%d)
LOCAL_BUILD="${2:-}"

# Verificar si buildx está disponible
if ! docker buildx version &>/dev/null && [ -z "$LOCAL_BUILD" ]; then
  echo "⚠️  Docker buildx no está disponible"
  echo "Instalando buildx o usando compilación local..."
  LOCAL_BUILD="--local"
fi

if [ "$LOCAL_BUILD" = "--local" ]; then
  echo "🔨 Construyendo imagen Docker (arquitectura local)..."
  docker build -t $IMAGE_NAME:latest .

  echo "📛 Etiquetando imagen para Docker Hub..."
  docker tag $IMAGE_NAME:latest $DOCKER_USERNAME/$IMAGE_NAME:latest
  docker tag $IMAGE_NAME:latest $DOCKER_USERNAME/$IMAGE_NAME:$VERSION

  echo "🔐 Iniciando sesión en Docker Hub..."
  docker login

  echo "📤 Subiendo imagen a Docker Hub..."
  docker push $DOCKER_USERNAME/$IMAGE_NAME:latest
  docker push $DOCKER_USERNAME/$IMAGE_NAME:$VERSION
else
  echo "🏗️  Construyendo imagen multi-arquitectura con buildx..."
  echo "   Arquitecturas: linux/amd64, linux/arm64"

  docker buildx build \
    --platform linux/amd64,linux/arm64 \
    -t $DOCKER_USERNAME/$IMAGE_NAME:latest \
    -t $DOCKER_USERNAME/$IMAGE_NAME:$VERSION \
    --push \
    .
fi

echo ""
echo "✅ ¡Imagen subida exitosamente!"
echo "📍 Repositorio: https://hub.docker.com/r/$DOCKER_USERNAME/$IMAGE_NAME"
echo ""
echo "Para descargar y ejecutar:"
echo "  docker pull $DOCKER_USERNAME/$IMAGE_NAME:latest"
echo "  docker run -d -p 3001:3001 --restart unless-stopped $DOCKER_USERNAME/$IMAGE_NAME:latest"
