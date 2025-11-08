const express = require('express');
const cors = require('cors');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const admin = require("firebase-admin");
require('dotenv').config();

const serviceAccount = require("./serviceKey.json");
const app = express();
const port = process.env.PORT || 3000;
app.use(cors());
app.use(express.json());


admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});


app.get('/', (req, res)=>{
    res.send('server is running successfully');  
})

const uri = `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@cluster0.gwyrdqg.mongodb.net/?appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

const verifyFirebaseToken = async(req, res, next)=>{
   const authorization = req.headers.authorization;
    if(!authorization){
    return   res.status(401).send({
        message: 'Unauthorized access.'
    })
   }
   const token = authorization.split(' ')[1]
  
   try {
       await admin.auth().verifyIdToken(token)
       next()


    
   } catch (error) {
    res.status(401).send({
        message: 'Unauthorized access.'
    })
   }
   
    
    
}

async function run() {
  try {
    
    await client.connect();
    const db = client.db('model_db');
    const modelCollection = db.collection('models');
    const downloadCollection = db.collection('downloads');

    app.get('/models', async(req, res)=>{
        const cursor = modelCollection.find();
        const result = await cursor.toArray();
        res.send(result);
    })
    app.get('/models/:id', verifyFirebaseToken, async(req, res)=>{
        const id = req.params.id;
        const query = {_id: new ObjectId(id)}
        const result = await modelCollection.findOne(query);
        res.send(result)
    })
    app.post ('/models',  async(req, res)=>{
        const newModel = req.body;
        const result = await modelCollection.insertOne(newModel);
        res.send(result);
    })
    app.put('/models/:id', verifyFirebaseToken,  async(req, res)=>{
        const updatedModel = req.body;
        const id = req.params.id;
        const query = {_id: new ObjectId(id)};
        const update = {
            $set: updatedModel
        }
        const result = await modelCollection.updateOne(query, update);
        res.send(result);
    })
    app.delete('/models/:id', verifyFirebaseToken, async(req, res)=>{
        const id = req.params.id;
        const query = {_id: new ObjectId(id)};
        const result = await modelCollection.deleteOne(query);
        res.send(result);
    })
    app.get('/latest-models', async(req, res)=>{
        const cursor = modelCollection.find().sort({created_at: -1}).limit(6);
        const result = await cursor.toArray();
        res.send(result);
    })
    app.get('/my-models', verifyFirebaseToken, async(req, res)=>{
        const email = req.query.email;
        const result = await modelCollection.find({created_by: email}).toArray();
        res.send(result);
    })

    app.post('/downloads/:id', async(req, res)=>{
        const data = req.body;
        const id = req.params.id;
        const result = await downloadCollection.insertOne(data);
        
        const query = {_id: new ObjectId(id)};
        const update = {
           $inc: {
            downloads: 1
           }
        }
         const downloadCounted = await modelCollection.updateOne(query, update);
        res.send(result, downloadCounted);

    })

    app.get('/my-downloads', verifyFirebaseToken, async(req, res)=>{
        const email = req.query.email;
        const result = await downloadCollection.find({downloaded_by: email}).toArray();
       
        res.send(result)
    })
    app.get('/search', async(req, res)=>{
        const search_text = req.query.search;
        const result = await modelCollection.find({name: {$regex: search_text, $options: 'i'}}).toArray();
        res.send(result);
    })

    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.listen(port, ()=>{
    console.log(`server is running on port: ${port}`)
})