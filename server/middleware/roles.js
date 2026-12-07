const requireAdmin = (req, res, next) => {
    if (req.userRole !== 3) {
        return res.status(403).json({ message: 'Требуются права администратора' });
    }
    next();
};

const requireStaff = (req, res, next) => {
    if (req.userRole !== 2 && req.userRole !== 3) {
        return res.status(403).json({ message: 'Доступ разрешён только сотрудникам' });
    }
    next();
};

module.exports = {
    requireAdmin,
    requireStaff,
};
