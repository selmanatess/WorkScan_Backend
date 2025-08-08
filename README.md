# example env file


DATABASE_URL="postgresql://postgres:passw@localhost:5432/dbname"

QR_SECRET=qr_secret
USER_SECRET=user_secret


# init db

edit env and run this command

npx prisma db push