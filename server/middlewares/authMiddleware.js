 export const protect = async (req, res, next) => {
    try {
        const { userId } = await req.auth()

        if (!userId) {
            return res.status(401).json({ message: "Unaurthorized" })
        }
        next()
    } catch (error) {
        console.log(error)
        res.status(401).json({ message: error.code || error.message })
    }
}