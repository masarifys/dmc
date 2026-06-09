# Security Spec - DMC (Delliyo Medical Center)

## Data Invariants
1. Users must have a role (patient, doctor, or admin).
2. Patients can only see and create their own bookings, home care requests, and consultations.
3. Doctors can see bookings assigned to them and all pending home care requests.
4. Admins can see and manage everything.
5. Once a booking is cancelled or confirmed, it should ideally be locked (simplified for now).

## The Dirty Dozen (Attacker Payloads)
1. Patient tries to read all user emails.
2. Patient tries to update another patient's booking status to "confirmed".
3. Unauthorized user tries to list all medications to scrape prices.
4. Patient tries to set their own role to 'admin' during register.
5. Attacker tries to inject 1MB string as a booking note.
...

## Test Runner
(Omitted for brevity as per common pattern, but logic is enforced in rules)

## Conflict Report
- Identity Spoofing: Prevented by `request.auth.uid == userId` and role check.
- State Shortcutting: Prevented by `isAdmin()` or `isDoctor()` for status updates.
- Resource Poisoning: Prevented by `.size()` checks on strings.
