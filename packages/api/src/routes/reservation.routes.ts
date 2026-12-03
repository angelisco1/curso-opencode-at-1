import { Router } from 'express'
import { ReservationController } from '@controllers/reservation.controller.js'
import { dbConfig } from '@config/database.js'
import { SqliteReservationRepository } from '@repositories/reservation.repository.js'
import { SqliteTableRepository } from '@repositories/table.repository.js'
import { ReservationService } from '@services/reservation.service.js'
import { authenticate, authorize } from '@shared/infrastructure/http/middlewares.js'

const reservationRepository = new SqliteReservationRepository(dbConfig)
const tableRepository = new SqliteTableRepository(dbConfig)
const reservationService = new ReservationService(reservationRepository, tableRepository)
const reservationController = new ReservationController(reservationService)

const router = Router({ mergeParams: true })

router.post('/', authenticate, authorize(['admin', 'manager', 'camarero']), reservationController.create)
router.get('/', authenticate, authorize(['admin', 'manager', 'camarero']), reservationController.getAll)

export default router
