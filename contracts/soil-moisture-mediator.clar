;;Soil Moisture Mediator Contract
;; Stops the flood-drought irrigation cycle

(define-constant CONTRACT-OWNER tx-sender)
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-INVALID-MOISTURE (err u101))
(define-constant ERR-PLANT-NOT-FOUND (err u102))
(define-constant ERR-ALREADY-REGISTERED (err u103))
(define-constant ERR-TOO-SOON (err u104))
(define-constant ERR-INVALID-THRESHOLD (err u105))
(define-constant MIN-MOISTURE u0)
(define-constant MAX-MOISTURE u100)
(define-constant OPTIMAL-MIN u30)
(define-constant OPTIMAL-MAX u70)
(define-constant CRITICAL-LOW u20)
(define-constant CRITICAL-HIGH u85)
(define-constant MIN-WATERING-INTERVAL u144)

(define-data-var total-plants uint u0)
(define-data-var total-waterings uint u0)
(define-data-var alert-count uint u0)

(define-map plants {plant-id: uint} {owner: principal, plant-name: (string-ascii 50), species: (string-ascii 50), registered-at: uint, active: bool})
(define-map moisture-status {plant-id: uint} {current-level: uint, last-updated: uint, last-watered: uint, readings-count: uint})
(define-map watering-events {plant-id: uint, event-id: uint} {moisture-before: uint, moisture-after: uint, amount-ml: uint, watered-by: principal, timestamp: uint, notes: (string-ascii 100)})
(define-map plant-thresholds {plant-id: uint} {min-threshold: uint, max-threshold: uint, critical-low: uint, critical-high: uint})
(define-map alerts {alert-id: uint} {plant-id: uint, alert-type: (string-ascii 20), severity: uint, moisture-level: uint, triggered-at: uint})
(define-map caregivers {plant-id: uint, caregiver: principal} {authorized: bool})

(define-private (is-authorized (plant-id uint) (user principal)) (let ((plant (unwrap! (map-get? plants {plant-id: plant-id}) false))) (or (is-eq user (get owner plant)) (default-to false (get authorized (map-get? caregivers {plant-id: plant-id, caregiver: user}))))))

(define-private (check-alert-conditions (plant-id uint) (moisture uint)) (let ((thresholds (unwrap! (map-get? plant-thresholds {plant-id: plant-id}) false)) (critical-low-val (get critical-low thresholds)) (critical-high-val (get critical-high thresholds))) (if (< moisture critical-low-val) (begin (create-alert plant-id "DROUGHT" u3 moisture) true) (if (> moisture critical-high-val) (begin (create-alert plant-id "FLOOD" u3 moisture) true) false))))

(define-private (create-alert (plant-id uint) (alert-type (string-ascii 20)) (severity uint) (moisture uint)) (let ((alert-id (var-get alert-count))) (map-set alerts {alert-id: alert-id} {plant-id: plant-id, alert-type: alert-type, severity: severity, moisture-level: moisture, triggered-at: stacks-block-height}) (var-set alert-count (+ alert-id u1)) true))

(define-public (register-plant (plant-name (string-ascii 50)) (species (string-ascii 50))) (let ((plant-id (+ (var-get total-plants) u1))) (asserts! (is-none (map-get? plants {plant-id: plant-id})) ERR-ALREADY-REGISTERED) (map-set plants {plant-id: plant-id} {owner: tx-sender, plant-name: plant-name, species: species, registered-at: stacks-block-height, active: true}) (map-set moisture-status {plant-id: plant-id} {current-level: u50, last-updated: stacks-block-height, last-watered: stacks-block-height, readings-count: u0}) (map-set plant-thresholds {plant-id: plant-id} {min-threshold: OPTIMAL-MIN, max-threshold: OPTIMAL-MAX, critical-low: CRITICAL-LOW, critical-high: CRITICAL-HIGH}) (var-set total-plants plant-id) (ok plant-id)))

(define-public (log-watering (plant-id uint) (moisture-after uint) (amount-ml uint) (notes (string-ascii 100))) (let ((status (unwrap! (map-get? moisture-status {plant-id: plant-id}) ERR-PLANT-NOT-FOUND)) (moisture-before (get current-level status)) (last-watered (get last-watered status)) (event-id (var-get total-waterings))) (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED) (asserts! (and (>= moisture-after MIN-MOISTURE) (<= moisture-after MAX-MOISTURE)) ERR-INVALID-MOISTURE) (asserts! (>= stacks-block-height (+ last-watered MIN-WATERING-INTERVAL)) ERR-TOO-SOON) (map-set watering-events {plant-id: plant-id, event-id: event-id} {moisture-before: moisture-before, moisture-after: moisture-after, amount-ml: amount-ml, watered-by: tx-sender, timestamp: stacks-block-height, notes: notes}) (map-set moisture-status {plant-id: plant-id} {current-level: moisture-after, last-updated: stacks-block-height, last-watered: stacks-block-height, readings-count: (+ (get readings-count status) u1)}) (var-set total-waterings (+ event-id u1)) (check-alert-conditions plant-id moisture-after) (ok event-id)))

(define-public (update-moisture-reading (plant-id uint) (moisture-level uint)) (let ((status (unwrap! (map-get? moisture-status {plant-id: plant-id}) ERR-PLANT-NOT-FOUND))) (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED) (asserts! (and (>= moisture-level MIN-MOISTURE) (<= moisture-level MAX-MOISTURE)) ERR-INVALID-MOISTURE) (map-set moisture-status {plant-id: plant-id} {current-level: moisture-level, last-updated: stacks-block-height, last-watered: (get last-watered status), readings-count: (+ (get readings-count status) u1)}) (check-alert-conditions plant-id moisture-level) (ok true)))

(define-public (update-thresholds (plant-id uint) (min-val uint) (max-val uint) (crit-low uint) (crit-high uint)) (let ((plant (unwrap! (map-get? plants {plant-id: plant-id}) ERR-PLANT-NOT-FOUND))) (asserts! (is-eq tx-sender (get owner plant)) ERR-NOT-AUTHORIZED) (asserts! (and (< crit-low min-val) (< min-val max-val) (< max-val crit-high)) ERR-INVALID-THRESHOLD) (map-set plant-thresholds {plant-id: plant-id} {min-threshold: min-val, max-threshold: max-val, critical-low: crit-low, critical-high: crit-high}) (ok true)))

(define-public (authorize-caregiver (plant-id uint) (caregiver principal)) (let ((plant (unwrap! (map-get? plants {plant-id: plant-id}) ERR-PLANT-NOT-FOUND))) (asserts! (is-eq tx-sender (get owner plant)) ERR-NOT-AUTHORIZED) (map-set caregivers {plant-id: plant-id, caregiver: caregiver} {authorized: true}) (ok true)))

(define-read-only (get-plant-info (plant-id uint)) (map-get? plants {plant-id: plant-id}))
(define-read-only (get-moisture-status (plant-id uint)) (map-get? moisture-status {plant-id: plant-id}))
(define-read-only (get-watering-event (plant-id uint) (event-id uint)) (map-get? watering-events {plant-id: plant-id, event-id: event-id}))
(define-read-only (get-thresholds (plant-id uint)) (map-get? plant-thresholds {plant-id: plant-id}))
(define-read-only (get-alert (alert-id uint)) (map-get? alerts {alert-id: alert-id}))
(define-read-only (get-total-plants) (ok (var-get total-plants)))
(define-read-only (get-total-waterings) (ok (var-get total-waterings)))
(define-read-only (get-alert-count) (ok (var-get alert-count)))
(define-read-only (needs-watering (plant-id uint)) (match (map-get? moisture-status {plant-id: plant-id}) status (match (map-get? plant-thresholds {plant-id: plant-id}) thresholds (ok (< (get current-level status) (get min-threshold thresholds))) (ok false)) (ok false)))
