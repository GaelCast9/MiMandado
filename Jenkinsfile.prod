pipeline {
    agent any

    environment {
        COMPOSE_PROJECT_NAME = 'mimandado-prod'
        COMPOSE_FILE = 'docker-compose.yml'
        ENV_FILE = credentials('mimandado-prod-env')
    }

    stages {
        stage('Parar servicios') {
            steps {
                echo 'Deteniendo contenedores de producción..'
                sh '''
                    docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} down || true
                '''
            }
        }

        stage('Eliminar imagenes') {
            steps {
                echo 'Eliminando imagenes antiguas de producción..'
                sh '''
                    IMAGES=$(docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} config --images | sort -u)

                    for IMAGE in $IMAGES; do
                        echo "Eliminando imagen: $IMAGE"
                        docker rmi "$IMAGE" || true
                    done
                '''
            }
        }

        stage('Construir imagenes') {
            steps {
                echo 'Generando nuevas imagenes de producción...'
                sh '''
                    docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} build --no-cache
                '''
            }
        }

        stage('Levantar servicios') {
            steps {
                echo 'Generando contenedores de producción..'
                sh '''
                    docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} up -d --force-recreate
                '''
            }
        }
    }

    post {
        success {
            echo 'Construccion del proyecto MiMandado (PROD) finalizada'
        }

        failure {
            echo 'Ocurrio un error en la construccion del proyecto MiMandado (PROD)'
        }
    }
}
