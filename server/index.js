const express = require('express');
const app = express();
const port = process.env.PORT || 3001;
const cors = require('cors');
const cookies = require('cookie-parser');
const { initDb } = require('./db/db');

const authRouter = require('./routes/auth');
const userRouter = require('./routes/user');
const rolesRouter = require('./routes/roles');
const skillsRouter = require('./routes/skills');
const tasksRouter = require('./routes/tasks');
const workEnvRouter = require('./routes/workEnvironments');
const motivationsRouter = require('./routes/motivations');
const softwareReqRouter = require('./routes/softwareRequirements');
const ticketsRouter = require('./routes/tickets');
const paymentsRouter = require('./routes/payments');
const logsRouter = require('./routes/logs');
const softwareVersionsRouter = require('./routes/softwareVersions');
const messagesRouter = require('./routes/messages');


app.use(express.json());
app.use(cookies());
app.use(
    cors({
        credentials: true,
        origin: true
    })
);

app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.removeHeader('ETag');
    next();
});

app.use('/auth', authRouter);
app.use('/user', userRouter);
app.use('/roles', rolesRouter);
app.use('/skills', skillsRouter);
app.use('/tasks', tasksRouter);
app.use('/work-environments', workEnvRouter);
app.use('/motivations', motivationsRouter);
app.use('/software-requirements', softwareReqRouter);
app.use('/tickets', ticketsRouter);
app.use('/payments', paymentsRouter);
app.use('/logs', logsRouter);
app.use('/software-versions', softwareVersionsRouter);
app.use('/messages', messagesRouter);

app.post('/profile', function (req, res, next) {
    console.log(req.body);
    res.json(req.body);
})

app.get('/', (req, res) => {
    res.send('Hello World!');
});

(async () => {
    await initDb();
    app.listen(port, () => {
        console.log(`Example app listening on port ${port}!`)
    });
})();