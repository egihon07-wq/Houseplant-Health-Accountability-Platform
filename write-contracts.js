const fs = require('fs');

// Soil Moisture Mediator Contract
const soilContract = `;;Soil Moisture Mediator Contract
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

(define-map plants
  { plant-id: uint }
  {
    owner: principal,
    plant-name: (string-ascii 50),
    species: (string-ascii 50),
    registered-at: uint,
    active: bool
  }
)

(define-map moisture-status
  { plant-id: uint }
  {
    current-level: uint,
    last-updated: uint,
    last-watered: uint,
    readings-count: uint
  }
)

(define-map watering-events
  { plant-id: uint, event-id: uint }
  {
    moisture-before: uint,
    moisture-after: uint,
    amount-ml: uint,
    watered-by: principal,
    timestamp: uint,
    notes: (string-ascii 100)
  }
)

(define-map plant-thresholds
  { plant-id: uint }
  {
    min-threshold: uint,
    max-threshold: uint,
    critical-low: uint,
    critical-high: uint
  }
)

(define-map alerts
  { alert-id: uint }
  {
    plant-id: uint,
    alert-type: (string-ascii 20),
    severity: uint,
    moisture-level: uint,
    triggered-at: uint
  }
)

(define-map caregivers
  { plant-id: uint, caregiver: principal }
  { authorized: bool }
)

(define-private (is-authorized (plant-id uint) (user principal))
  (let ((plant (unwrap! (map-get? plants {plant-id: plant-id}) false)))
    (or 
      (is-eq user (get owner plant))
      (default-to false (get authorized (map-get? caregivers {plant-id: plant-id, caregiver: user})))
    )
  )
)

(define-private (check-alert-conditions (plant-id uint) (moisture uint))
  (let (
    (thresholds (unwrap! (map-get? plant-thresholds {plant-id: plant-id}) false))
    (critical-low-val (get critical-low thresholds))
    (critical-high-val (get critical-high thresholds))
  )
    (if (< moisture critical-low-val)
      (begin
        (create-alert plant-id "DROUGHT" u3 moisture)
        true
      )
      (if (> moisture critical-high-val)
        (begin
          (create-alert plant-id "FLOOD" u3 moisture)
          true
        )
        false
      )
    )
  )
)

(define-private (create-alert (plant-id uint) (alert-type (string-ascii 20)) (severity uint) (moisture uint))
  (let ((alert-id (var-get alert-count)))
    (map-set alerts
      {alert-id: alert-id}
      {
        plant-id: plant-id,
        alert-type: alert-type,
        severity: severity,
        moisture-level: moisture,
        triggered-at: stacks-block-height
      }
    )
    (var-set alert-count (+ alert-id u1))
    true
  )
)

(define-public (register-plant (plant-name (string-ascii 50)) (species (string-ascii 50)))
  (let ((plant-id (+ (var-get total-plants) u1)))
    (asserts! (is-none (map-get? plants {plant-id: plant-id})) ERR-ALREADY-REGISTERED)
    
    (map-set plants
      {plant-id: plant-id}
      {
        owner: tx-sender,
        plant-name: plant-name,
        species: species,
        registered-at: stacks-block-height,
        active: true
      }
    )
    
    (map-set moisture-status
      {plant-id: plant-id}
      {
        current-level: u50,
        last-updated: stacks-block-height,
        last-watered: stacks-block-height,
        readings-count: u0
      }
    )
    
    (map-set plant-thresholds
      {plant-id: plant-id}
      {
        min-threshold: OPTIMAL-MIN,
        max-threshold: OPTIMAL-MAX,
        critical-low: CRITICAL-LOW,
        critical-high: CRITICAL-HIGH
      }
    )
    
    (var-set total-plants plant-id)
    (ok plant-id)
  )
)

(define-public (log-watering (plant-id uint) (moisture-after uint) (amount-ml uint) (notes (string-ascii 100)))
  (let (
    (status (unwrap! (map-get? moisture-status {plant-id: plant-id}) ERR-PLANT-NOT-FOUND))
    (moisture-before (get current-level status))
    (last-watered (get last-watered status))
    (event-id (var-get total-waterings))
  )
    (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (and (>= moisture-after MIN-MOISTURE) (<= moisture-after MAX-MOISTURE)) ERR-INVALID-MOISTURE)
    (asserts! (>= stacks-block-height (+ last-watered MIN-WATERING-INTERVAL)) ERR-TOO-SOON)
    
    (map-set watering-events
      {plant-id: plant-id, event-id: event-id}
      {
        moisture-before: moisture-before,
        moisture-after: moisture-after,
        amount-ml: amount-ml,
        watered-by: tx-sender,
        timestamp: stacks-block-height,
        notes: notes
      }
    )
    
    (map-set moisture-status
      {plant-id: plant-id}
      {
        current-level: moisture-after,
        last-updated: stacks-block-height,
        last-watered: stacks-block-height,
        readings-count: (+ (get readings-count status) u1)
      }
    )
    
    (var-set total-waterings (+ event-id u1))
    (check-alert-conditions plant-id moisture-after)
    (ok event-id)
  )
)

(define-public (update-moisture-reading (plant-id uint) (moisture-level uint))
  (let ((status (unwrap! (map-get? moisture-status {plant-id: plant-id}) ERR-PLANT-NOT-FOUND)))
    (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (and (>= moisture-level MIN-MOISTURE) (<= moisture-level MAX-MOISTURE)) ERR-INVALID-MOISTURE)
    
    (map-set moisture-status
      {plant-id: plant-id}
      {
        current-level: moisture-level,
        last-updated: stacks-block-height,
        last-watered: (get last-watered status),
        readings-count: (+ (get readings-count status) u1)
      }
    )
    
    (check-alert-conditions plant-id moisture-level)
    (ok true)
  )
)

(define-public (update-thresholds (plant-id uint) (min-val uint) (max-val uint) (crit-low uint) (crit-high uint))
  (let ((plant (unwrap! (map-get? plants {plant-id: plant-id}) ERR-PLANT-NOT-FOUND)))
    (asserts! (is-eq tx-sender (get owner plant)) ERR-NOT-AUTHORIZED)
    (asserts! (and (< crit-low min-val) (< min-val max-val) (< max-val crit-high)) ERR-INVALID-THRESHOLD)
    
    (map-set plant-thresholds
      {plant-id: plant-id}
      {
        min-threshold: min-val,
        max-threshold: max-val,
        critical-low: crit-low,
        critical-high: crit-high
      }
    )
    (ok true)
  )
)

(define-public (authorize-caregiver (plant-id uint) (caregiver principal))
  (let ((plant (unwrap! (map-get? plants {plant-id: plant-id}) ERR-PLANT-NOT-FOUND)))
    (asserts! (is-eq tx-sender (get owner plant)) ERR-NOT-AUTHORIZED)
    (map-set caregivers {plant-id: plant-id, caregiver: caregiver} {authorized: true})
    (ok true)
  )
)

(define-read-only (get-plant-info (plant-id uint))
  (map-get? plants {plant-id: plant-id})
)

(define-read-only (get-moisture-status (plant-id uint))
  (map-get? moisture-status {plant-id: plant-id})
)

(define-read-only (get-watering-event (plant-id uint) (event-id uint))
  (map-get? watering-events {plant-id: plant-id, event-id: event-id})
)

(define-read-only (get-thresholds (plant-id uint))
  (map-get? plant-thresholds {plant-id: plant-id})
)

(define-read-only (get-alert (alert-id uint))
  (map-get? alerts {alert-id: alert-id})
)

(define-read-only (get-total-plants)
  (ok (var-get total-plants))
)

(define-read-only (get-total-waterings)
  (ok (var-get total-waterings))
)

(define-read-only (get-alert-count)
  (ok (var-get alert-count))
)

(define-read-only (needs-watering (plant-id uint))
  (match (map-get? moisture-status {plant-id: plant-id})
    status
      (match (map-get? plant-thresholds {plant-id: plant-id})
        thresholds (ok (< (get current-level status) (get min-threshold thresholds)))
        (ok false)
      )
    (ok false)
  )
)
`;

// Sunlight OKR Dashboard Contract  
const sunlightContract = `;;Sunlight OKR Dashboard Contract
;; Tracks KPIs for leaf morale and window real estate

(define-constant CONTRACT-OWNER tx-sender)
(define-constant ERR-NOT-AUTHORIZED (err u200))
(define-constant ERR-PLANT-NOT-FOUND (err u201))
(define-constant ERR-INVALID-VALUE (err u202))
(define-constant ERR-ALREADY-EXISTS (err u203))
(define-constant ERR-NO-DATA (err u204))

(define-constant MIN-SUNLIGHT-HOURS u2)
(define-constant OPTIMAL-SUNLIGHT-HOURS u6)
(define-constant MAX-SUNLIGHT-HOURS u12)
(define-constant MIN-MORALE u0)
(define-constant MAX-MORALE u100)
(define-constant HEALTHY-MORALE-THRESHOLD u70)
(define-constant CRITICAL-MORALE-THRESHOLD u40)
(define-constant WINDOW-POSITION-OPTIMAL u100)
(define-constant WINDOW-POSITION-GOOD u75)
(define-constant WINDOW-POSITION-FAIR u50)
(define-constant WEIGHT-SUNLIGHT u40)
(define-constant WEIGHT-MORALE u35)
(define-constant WEIGHT-CONSISTENCY u25)

(define-data-var total-plants uint u0)
(define-data-var total-daily-logs uint u0)
(define-data-var total-okr-records uint u0)

(define-map plants
  { plant-id: uint }
  {
    owner: principal,
    plant-name: (string-ascii 50),
    light-requirement: (string-ascii 20),
    window-position: (string-ascii 30),
    registered-at: uint,
    active: bool
  }
)

(define-map daily-logs
  { plant-id: uint, day: uint }
  {
    sunlight-hours: uint,
    leaf-morale: uint,
    window-score: uint,
    notes: (string-ascii 150),
    logged-by: principal,
    logged-at: uint
  }
)

(define-map leaf-metrics
  { plant-id: uint }
  {
    color-score: uint,
    firmness-score: uint,
    growth-rate: uint,
    overall-morale: uint,
    last-assessed: uint
  }
)

(define-map okr-records
  { plant-id: uint, period: uint }
  {
    objective: (string-ascii 100),
    target-sunlight: uint,
    actual-sunlight: uint,
    target-morale: uint,
    actual-morale: uint,
    success-rate: uint,
    period-start: uint,
    period-end: uint
  }
)

(define-map window-allocation
  { plant-id: uint }
  {
    window-name: (string-ascii 30),
    direction: (string-ascii 10),
    allocated-hours: uint,
    position-score: uint,
    last-rotated: uint
  }
)

(define-map performance-stats
  { plant-id: uint }
  {
    total-days-tracked: uint,
    average-sunlight: uint,
    average-morale: uint,
    consistency-score: uint,
    overall-performance: uint,
    last-calculated: uint
  }
)

(define-map caregivers
  { plant-id: uint, caregiver: principal }
  { authorized: bool }
)

(define-private (is-authorized (plant-id uint) (user principal))
  (let ((plant (unwrap! (map-get? plants {plant-id: plant-id}) false)))
    (or 
      (is-eq user (get owner plant))
      (default-to false (get authorized (map-get? caregivers {plant-id: plant-id, caregiver: user})))
    )
  )
)

(define-private (calculate-sunlight-score (hours uint))
  (if (>= hours OPTIMAL-SUNLIGHT-HOURS)
    u100
    (if (>= hours MIN-SUNLIGHT-HOURS)
      (/ (* hours u100) OPTIMAL-SUNLIGHT-HOURS)
      (/ (* hours u50) MIN-SUNLIGHT-HOURS)
    )
  )
)

(define-private (calculate-performance-score (sunlight-score uint) (morale uint) (consistency uint))
  (/ (+
    (* sunlight-score WEIGHT-SUNLIGHT)
    (* morale WEIGHT-MORALE)
    (* consistency WEIGHT-CONSISTENCY)
  ) u100)
)

(define-public (register-plant (plant-name (string-ascii 50)) (light-requirement (string-ascii 20)) (window-position (string-ascii 30)))
  (let ((plant-id (+ (var-get total-plants) u1)))
    (asserts! (is-none (map-get? plants {plant-id: plant-id})) ERR-ALREADY-EXISTS)
    
    (map-set plants
      {plant-id: plant-id}
      {
        owner: tx-sender,
        plant-name: plant-name,
        light-requirement: light-requirement,
        window-position: window-position,
        registered-at: stacks-block-height,
        active: true
      }
    )
    
    (map-set leaf-metrics
      {plant-id: plant-id}
      {
        color-score: u70,
        firmness-score: u70,
        growth-rate: u50,
        overall-morale: u70,
        last-assessed: stacks-block-height
      }
    )
    
    (map-set performance-stats
      {plant-id: plant-id}
      {
        total-days-tracked: u0,
        average-sunlight: u0,
        average-morale: u0,
        consistency-score: u100,
        overall-performance: u70,
        last-calculated: stacks-block-height
      }
    )
    
    (var-set total-plants plant-id)
    (ok plant-id)
  )
)

(define-public (log-daily-metrics (plant-id uint) (sunlight-hours uint) (leaf-morale uint) (window-score uint) (notes (string-ascii 150)))
  (let ((day (/ stacks-block-height u144)))
    (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (<= sunlight-hours MAX-SUNLIGHT-HOURS) ERR-INVALID-VALUE)
    (asserts! (and (>= leaf-morale MIN-MORALE) (<= leaf-morale MAX-MORALE)) ERR-INVALID-VALUE)
    (asserts! (is-some (map-get? plants {plant-id: plant-id})) ERR-PLANT-NOT-FOUND)
    
    (map-set daily-logs
      {plant-id: plant-id, day: day}
      {
        sunlight-hours: sunlight-hours,
        leaf-morale: leaf-morale,
        window-score: window-score,
        notes: notes,
        logged-by: tx-sender,
        logged-at: stacks-block-height
      }
    )
    
    (var-set total-daily-logs (+ (var-get total-daily-logs) u1))
    (ok day)
  )
)

(define-public (update-leaf-assessment (plant-id uint) (color-score uint) (firmness-score uint) (growth-rate uint))
  (let (
    (overall-morale (/ (+ color-score firmness-score growth-rate) u3))
  )
    (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (is-some (map-get? plants {plant-id: plant-id})) ERR-PLANT-NOT-FOUND)
    (asserts! (<= color-score MAX-MORALE) ERR-INVALID-VALUE)
    (asserts! (<= firmness-score MAX-MORALE) ERR-INVALID-VALUE)
    (asserts! (<= growth-rate MAX-MORALE) ERR-INVALID-VALUE)
    
    (map-set leaf-metrics
      {plant-id: plant-id}
      {
        color-score: color-score,
        firmness-score: firmness-score,
        growth-rate: growth-rate,
        overall-morale: overall-morale,
        last-assessed: stacks-block-height
      }
    )
    
    (ok overall-morale)
  )
)

(define-public (allocate-window-space (plant-id uint) (window-name (string-ascii 30)) (direction (string-ascii 10)) (allocated-hours uint) (position-score uint))
  (begin
    (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (is-some (map-get? plants {plant-id: plant-id})) ERR-PLANT-NOT-FOUND)
    (asserts! (<= allocated-hours MAX-SUNLIGHT-HOURS) ERR-INVALID-VALUE)
    
    (map-set window-allocation
      {plant-id: plant-id}
      {
        window-name: window-name,
        direction: direction,
        allocated-hours: allocated-hours,
        position-score: position-score,
        last-rotated: stacks-block-height
      }
    )
    
    (ok true)
  )
)

(define-public (create-okr (plant-id uint) (period uint) (objective (string-ascii 100)) (target-sunlight uint) (target-morale uint))
  (begin
    (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (is-some (map-get? plants {plant-id: plant-id})) ERR-PLANT-NOT-FOUND)
    (asserts! (is-none (map-get? okr-records {plant-id: plant-id, period: period})) ERR-ALREADY-EXISTS)
    
    (map-set okr-records
      {plant-id: plant-id, period: period}
      {
        objective: objective,
        target-sunlight: target-sunlight,
        actual-sunlight: u0,
        target-morale: target-morale,
        actual-morale: u0,
        success-rate: u0,
        period-start: stacks-block-height,
        period-end: u0
      }
    )
    
    (var-set total-okr-records (+ (var-get total-okr-records) u1))
    (ok true)
  )
)

(define-public (update-okr-results (plant-id uint) (period uint) (actual-sunlight uint) (actual-morale uint))
  (let (
    (okr (unwrap! (map-get? okr-records {plant-id: plant-id, period: period}) ERR-NO-DATA))
    (sunlight-achievement (/ (* actual-sunlight u100) (get target-sunlight okr)))
    (morale-achievement (/ (* actual-morale u100) (get target-morale okr)))
    (success-rate (/ (+ sunlight-achievement morale-achievement) u2))
  )
    (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED)
    
    (map-set okr-records
      {plant-id: plant-id, period: period}
      {
        objective: (get objective okr),
        target-sunlight: (get target-sunlight okr),
        actual-sunlight: actual-sunlight,
        target-morale: (get target-morale okr),
        actual-morale: actual-morale,
        success-rate: success-rate,
        period-start: (get period-start okr),
        period-end: stacks-block-height
      }
    )
    
    (ok success-rate)
  )
)

(define-public (calculate-performance (plant-id uint) (days-tracked uint) (avg-sunlight uint) (avg-morale uint) (consistency uint))
  (let (
    (sunlight-score (calculate-sunlight-score avg-sunlight))
    (performance (calculate-performance-score sunlight-score avg-morale consistency))
  )
    (asserts! (is-authorized plant-id tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (is-some (map-get? plants {plant-id: plant-id})) ERR-PLANT-NOT-FOUND)
    
    (map-set performance-stats
      {plant-id: plant-id}
      {
        total-days-tracked: days-tracked,
        average-sunlight: avg-sunlight,
        average-morale: avg-morale,
        consistency-score: consistency,
        overall-performance: performance,
        last-calculated: stacks-block-height
      }
    )
    
    (ok performance)
  )
)

(define-public (authorize-caregiver (plant-id uint) (caregiver principal))
  (let ((plant (unwrap! (map-get? plants {plant-id: plant-id}) ERR-PLANT-NOT-FOUND)))
    (asserts! (is-eq tx-sender (get owner plant)) ERR-NOT-AUTHORIZED)
    (map-set caregivers {plant-id: plant-id, caregiver: caregiver} {authorized: true})
    (ok true)
  )
)

(define-read-only (get-plant-info (plant-id uint))
  (map-get? plants {plant-id: plant-id})
)

(define-read-only (get-daily-log (plant-id uint) (day uint))
  (map-get? daily-logs {plant-id: plant-id, day: day})
)

(define-read-only (get-leaf-metrics (plant-id uint))
  (map-get? leaf-metrics {plant-id: plant-id})
)

(define-read-only (get-okr (plant-id uint) (period uint))
  (map-get? okr-records {plant-id: plant-id, period: period})
)

(define-read-only (get-window-allocation (plant-id uint))
  (map-get? window-allocation {plant-id: plant-id})
)

(define-read-only (get-performance-stats (plant-id uint))
  (map-get? performance-stats {plant-id: plant-id})
)

(define-read-only (get-total-plants)
  (ok (var-get total-plants))
)

(define-read-only (get-total-logs)
  (ok (var-get total-daily-logs))
)

(define-read-only (get-total-okrs)
  (ok (var-get total-okr-records))
)

(define-read-only (get-current-day)
  (ok (/ stacks-block-height u144))
)
`;

// Write files
fs.writeFileSync('contracts/soil-moisture-mediator.clar', soilContract, 'utf8');
fs.writeFileSync('contracts/sunlight-OKR-dashboard.clar', sunlightContract, 'utf8');

console.log('✓ Contracts written successfully');
console.log('✓ soil-moisture-mediator.clar:', soilContract.split('\\n').length, 'lines');
console.log('✓ sunlight-OKR-dashboard.clar:', sunlightContract.split('\\n').length, 'lines');
