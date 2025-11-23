# GGPanel

A modern, flexible reporting platform for managing and visualizing data.

## Features

- **Flexible Data Model**: Support for Entity-Attribute-Value (EAV) data structures
- **Powerful Table View**: Advanced table with sorting, filtering, column management, and more
- **Column Configuration**: Customize columns with types, formats, and display options
- **Role-Based Access**: Admin and user roles with appropriate permissions
- **Bulk Data Import**: Upload JSON/JSONL files to quickly populate reports
- **Shareable URLs**: Share reports with all UI state preserved in the URL

## Technology Stack

### Backend
- **FastAPI**: Modern Python web framework
- **SQLModel**: SQL database ORM
- **SQLite**: Development database (easily upgradeable to PostgreSQL)
- **JWT**: Secure authentication
- **bcrypt**: Password hashing

### Frontend
- **React**: UI library
- **TypeScript**: Type-safe JavaScript
- **Vite**: Fast build tool
- **TanStack Table**: Powerful table component
- **React Query**: Server state management
- **Zustand**: Client state management

## Getting Started

See the README.md files in `/backend` and `/frontend` directories for detailed setup instructions.

## Architecture

For detailed architecture decisions and design rationale, see `architecture.md`.

