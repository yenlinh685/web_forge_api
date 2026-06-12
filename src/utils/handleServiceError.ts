import { AppError, InternalServerError } from '~/app/errors/errors'

const handleServiceError = (error: any): never => {
    if (error instanceof AppError) {
        throw error
    }

    console.log(error)

    throw new InternalServerError({ message: error.message + ' ' + error.stack })
}

export default handleServiceError
