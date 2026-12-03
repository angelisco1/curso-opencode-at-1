import { Router } from 'express'
import { ReservationController } from '@controllers/reservation.controller.js'
import { dbConfig } from '@config/database.js'
import { SqliteReservationRepository } from '@repositories/reservation.repository.js'
import { SqliteTableRepository } from '@repositories/table.repository.js'
import { ReservationService } from '@services/reservation.service.js'

const reservationRepository = new SqliteReservationRepository(dbConfig)
const tableRepository = new SqliteTableRepository(dbConfig)
const reservationService = new ReservationService(reservationRepository, tableRepository)
const reservationController = new ReservationController(reservationService)

const router = Router({ mergeParams: true })

router.post('/validate', reservationController.validateCode)

export default router
