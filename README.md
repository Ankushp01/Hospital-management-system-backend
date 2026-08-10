# Hospital Management System

A full-stack web application for managing hospital operations including users, doctors, patients, staff, and appointments.

The application provides role-based access to hospital functionality through a React frontend and Node.js/Express backend.

## Features

* User registration and authentication
* JWT-based authentication
* Role-based access control
* Doctor management
* Patient management
* Staff management
* Doctor listing
* Appointment booking and management
* RESTful backend APIs
* MongoDB database integration
* Mongoose data modeling
* Protected API routes
* Responsive React frontend

## User Roles

The system supports four primary user roles:

```text
Admin
Doctor
Staff
Patient
```

Different roles receive access to different parts of the system.

## Tech Stack

### Frontend

* React.js
* React Router
* Axios

### Backend

* Node.js
* Express.js
* REST APIs
* JWT

### Database

* MongoDB
* Mongoose

## Architecture

```text
React Frontend
      │
      │ HTTP / REST API
      ▼
Express.js Server
      │
      ├── Authentication
      ├── Authorization
      ├── Appointment APIs
      ├── Doctor APIs
      └── Patient APIs
              │
              ▼
          Mongoose
              │
              ▼
           MongoDB
```

## Authentication Flow

The application uses JSON Web Tokens for authentication.

```text
User Login
    ↓
Credentials validated
    ↓
JWT generated
    ↓
Token returned to client
    ↓
Client sends token with requests
    ↓
Authentication middleware
    ↓
Protected API access
```

Role information is used to determine whether a user is authorized to perform a particular operation.

## Appointment Workflow

```text
Patient
  ↓
View Doctors
  ↓
Select Doctor
  ↓
Select Appointment
  ↓
Submit Request
  ↓
Backend Validation
  ↓
MongoDB
  ↓
Appointment Created
```

## Database

The application uses MongoDB with Mongoose for schema definition and database interaction.

Major entities include:

```text
User
Doctor
Patient
Appointment
Staff
```

User accounts contain a profession/role that determines access to protected functionality.

## API Structure

The backend follows a REST-based architecture.

Typical operations include:

```text
POST   /api/auth/register
POST   /api/auth/login

GET    /api/doctors
GET    /api/patients

POST   /api/appointments
GET    /api/appointments
```

The exact routes may vary depending on the deployed version.

## Security

* Password authentication
* JWT-based sessions
* Protected API endpoints
* Authentication middleware
* Role-based authorization
* Server-side validation

## Key Learning Outcomes

This project provided practical experience with:

* Full-stack application architecture
* REST API development
* JWT authentication
* Role-based authorization
* MongoDB and Mongoose
* React frontend/backend integration
* API error handling
* Database schema design

## Future Improvements

* Doctor availability scheduling
* Appointment conflict detection
* Prescription management
* Medical record management
* Email/SMS appointment notifications
* Payment integration
* Admin analytics dashboard

## License

This project was developed as an academic/full-stack software project.
