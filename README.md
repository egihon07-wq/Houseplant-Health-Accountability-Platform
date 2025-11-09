# Houseplant Health Accountability Platform

> Prevents photosynthesis negligence via passive-aggressive reminders.

## Overview

The Houseplant Health Accountability Platform is a blockchain-based system designed to combat the silent epidemic of houseplant neglect. By leveraging smart contracts on the Stacks blockchain, this platform creates an immutable record of plant care commitments and tracks performance metrics with the seriousness they deserve.

## Problem Statement

Indoor plants are suffering from inconsistent care patterns, primarily the notorious "flood then drought" irrigation cycle and inadequate sunlight exposure. This platform addresses these issues through:

- **Accountability**: Immutable records of care commitments
- **Transparency**: Public tracking of plant health metrics
- **Incentivization**: Performance-based rewards for consistent care

## Smart Contracts

### 1. Soil Moisture Mediator (`soil-moisture-mediator.clar`)

This contract prevents the destructive "flood then drought" irrigation cycle by:

- Tracking soil moisture levels over time
- Recording watering events with timestamps
- Enforcing optimal moisture ranges
- Alerting caregivers when intervention is needed
- Maintaining historical data for pattern analysis

**Key Features:**
- Moisture level logging
- Watering schedule management
- Threshold violation tracking
- Emergency drought/flood detection

### 2. Sunlight OKR Dashboard (`sunlight-OKR-dashboard.clar`)

This contract monitors and reports on critical plant vitality metrics:

- Tracking daily sunlight exposure hours
- Monitoring leaf health indicators (morale)
- Managing window real estate allocation
- Setting and tracking Objectives and Key Results (OKRs)
- Performance scoring and historical trends

**Key Features:**
- Daily sunlight hour logging
- Leaf morale assessment (color, firmness, growth)
- Window position optimization
- KPI tracking and reporting
- Seasonal adjustment recommendations

## Technical Stack

- **Blockchain**: Stacks
- **Smart Contract Language**: Clarity
- **Development Framework**: Clarinet
- **Testing**: Clarinet unit tests

## Installation

### Prerequisites

- [Clarinet](https://github.com/hirosystems/clarinet) installed
- Node.js (v16 or higher)
- Git

### Setup

```bash
# Clone the repository
git clone https://github.com/egihon07-wq/Houseplant-Health-Accountability-Platform.git

# Navigate to project directory
cd Houseplant-Health-Accountability-Platform

# Install dependencies
npm install

# Check contracts
clarinet check
```

## Usage

### Running Tests

```bash
clarinet test
```

### Deploying Contracts

```bash
# Deploy to devnet
clarinet integrate

# Deploy to testnet (configure settings/Testnet.toml first)
clarinet deploy --testnet
```

### Interacting with Contracts

#### Soil Moisture Mediator

```clarity
;; Record a watering event
(contract-call? .soil-moisture-mediator log-watering u50)

;; Check current moisture level
(contract-call? .soil-moisture-mediator get-current-moisture)

;; Get watering history
(contract-call? .soil-moisture-mediator get-watering-history)
```

#### Sunlight OKR Dashboard

```clarity
;; Log daily sunlight hours
(contract-call? .sunlight-OKR-dashboard log-sunlight-hours u6)

;; Update leaf morale score
(contract-call? .sunlight-OKR-dashboard update-leaf-morale u85)

;; Get current KPIs
(contract-call? .sunlight-OKR-dashboard get-current-kpis)
```

## Architecture

### Data Models

**Soil Moisture Data:**
- Timestamp
- Moisture percentage (0-100)
- Caregiver address
- Notes/observations

**Sunlight & Morale Data:**
- Date
- Sunlight hours
- Leaf health score
- Window position
- Environmental factors

### Security Considerations

- Only authorized caregivers can update plant data
- All measurements are immutable once recorded
- Threshold violations trigger automatic alerts
- Historical data cannot be tampered with

## Roadmap

- [ ] Phase 1: Core contract deployment
- [ ] Phase 2: Web interface for data visualization
- [ ] Phase 3: Mobile app for on-the-go plant care
- [ ] Phase 4: IoT sensor integration
- [ ] Phase 5: Multi-plant portfolio management
- [ ] Phase 6: Social features and plant care communities

## Contributing

We welcome contributions! Please see our contributing guidelines for:

- Code style conventions
- Testing requirements
- Pull request process
- Issue reporting

## License

MIT License - see LICENSE file for details

## Support

For questions, issues, or passive-aggressive plant care tips:

- Open an issue on GitHub
- Contact: [GitHub Issues](https://github.com/egihon07-wq/Houseplant-Health-Accountability-Platform/issues)

## Acknowledgments

Dedicated to all the houseplants that have suffered from neglect. May their sacrifice lead to better care for future generations of indoor flora.

---

**Disclaimer**: This platform cannot guarantee plant survival but can definitely prove whose fault it was when things go wrong.
