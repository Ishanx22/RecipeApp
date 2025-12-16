import mongoose from "mongoose";

const userSchema=new mongoose.Schema({
    username:String,
    password:String,
    savedRecipes:[
        {
        title: String,
        ingredients: [String],
        instructions: [String],
        
        }
    ]
})

const usersModel=mongoose.model("Users",userSchema);
export default usersModel