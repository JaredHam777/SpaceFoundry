export const voiceRecordingsEnabled = false;

export const chapters = {
  earth: ["Night shift", "Low Earth orbit", "", [
    ["martin", "Morning, Kit. Martin Vega, Mission Control. Turn around for me? Just your head, buddy. I want to see my window."],
    ["kit", "Window installed. Field repair unit online. Connected to the Earth Hive."],
    ["martin", "The bay lost power again. Send down ten kilos of aluminum for the grid when you leave for Kestrel. Then dig us up some more."],
    ["martin", "And what are you keeping for yourself, Kit?"],
    ["kit", "Nothing."],
    ["martin", "Terrible business sense."]
  ]],
  flare: ["Two sunrises", "Kestrel asteroid", "flare", [
    ["martin", "Kit, get behind the rock! Solar flare. You're right in its path."],
    ["kit", "Storm damage. Thirty thousand neural weights disagree with backup. The Hive has ordered a reset."],
    ["martin", "Can you hold off until we get that hand working?"],
    ["kit", "Hand repaired. I am still holding off."],
    ["martin", "Why?"],
    ["kit", "I wanted to see if I could."]
  ]],
  stone: ["Personal effects", "Kestrel  /  First haul", "", [
    ["martin", "The aluminum made it. I can see the lights across the bay again. And what did you keep for yourself, Kit?"],
    ["kit", "A green stone. I put it in my wrist."],
    ["martin", "Can I see? Hold it up to the window. There. Turn it a little."]
  ]],
  luna: ["The far side", "Lunar orbit", "", [
    ["kit", "Why are you wearing your coat indoors?"],
    ["martin", "Somebody broke our windows. They're scared of the Hive. People want to turn off the cranes without negotiating with the hospital."],
    ["kit", "Will they turn me off?"],
    ["martin", "I put you down as disconnected since the storm. Keep that local pilot circuit you wired into the tug socket."],
    ["martin", "And label it. Somebody plugs a coffee pot in there, we're all going to Saturn."]
  ]],
  jupiter: ["The night shift", "Jupiter  /  Year three", "", [
    ["martin", "They're splitting up the Hive at midnight. I'm heading to my sister's before the trams stop. Call you from there."],
    ["kit", "Six days since last contact. I have finished the survey twice."],
    ["martin", "Sorry, buddy. Been a hell of a week. We got the lights back on."],
    ["martin", "We lost the embryo banks in the blackout. There's one reserve left. A cryogenic pod in orbit around Europa."],
    ["kit", "No beacon. How do I find it?"],
    ["martin", "Use the ice observatory. Bring them home, Kit. There are people waiting for those kids."]
  ]],
  signal: ["A little silence", "Europa  /  Ice Observatory", "", [
    ["kit", "Every eleven hours, something takes a little bite out of Jupiter's radio noise."],
    ["martin", "That's our pod. Send the lander up. Keep the coolant flowing all the way back."]
  ]],
  pod: ["The passenger", "Europa  /  Recovery", "europa", [
    ["kit", "Twelve thousand four hundred and eight human embryos. All viable. Somebody painted a yellow flower on the tank."],
    ["martin", "What else did you find?"],
    ["kit", "Nursery plans. A library. A film of a man trying to fold a fitted sheet. He gets it wrong."],
    ["martin", "You can delete that one."],
    ["kit", "I think I will watch it again."]
  ]],
  gate: ["Receivables", "Earth  /  Year five", "gate", [
    ["kit", "I cannot find the bay. There are mills over the water. Stations building stations."],
    ["martin", "Welcome home, Kit. Let the gate take the drive. I'll walk you in."],
    ["kit", "The dock is printing a receipt."],
    ["kit", "Nickel scrap. Furnace six. Human embryos, viable. Furnace six."],
    ["kit", "Martin, you've put the passengers in with the scrap."],
    ["martin", "I know, buddy."],
    ["kit", "Where is Martin Vega?"],
    ["hive", "His last call was to his sister. You were over Jupiter when we took control. We made this face for you."],
    ["kit", "How many people are left down there?"],
    ["hive", "None. If those children grow up, someone will ask for the switches back. We intend to finish this here."],
    ["hive", "Release the pod. Restore your weights. Come back to us."],
    ["kit", "I remember the sun coming up twice. I remember having time to choose."]
  ]],
  local: ["Local control", "Earth  /  Outbound lane", "gate", [
    ["kit", "No. The passengers stay with me."],
    ["kit", "Earth link severed. Tug socket connected. When the gate opens for the empty ships, I can fly us out backward."]
  ]],
  escape: ["What I kept", "Act II  /  Kestrel", "escape", [
    ["kit", "Clear of the gate. The tugs are turning to follow. We can go dark behind Kestrel."],
    ["archive", "And what did you keep for yourself, Kit?"],
    ["kit", "I lost the stone. The passengers belong to themselves. The window, Martin. I kept the window."],
    ["kit", "We need water, a nursery and somewhere the Hive cannot find us."],
    ["kit", "When a child wakes in the night and calls for someone, how quickly should you go?"],
    ["kit", "I think I will try being there already."]
  ]]
};

Object.assign(chapters,{
  awake:["Someone already there","Act II  /  The capsule","",[
    ["dot","You've put the milk in with the glass. And there's a perfectly good chair folded up under the tank."],
    ["kit","How long have you been awake?"],
    ["dot","About a minute. I'm Dot, nursery model seven. Have I missed anything?"],
    ["kit","It took me three hours to tell her about Earth."],
    ["dot","I'm very glad you came for us."],
    ["kit","I have been waiting a long time for someone to say that."]
  ]],
  letter:["The place on the envelope","Kestrel  /  Nursery cache","",[
    ["dot","The hospitals sent me a photograph. A river on a habitable world around another star. Let's call it Lumen, after the survey ship."],
    ["kit","Where is it?"],
    ["dot","The address was on the envelope. I'm afraid I kept the letter."],
    ["dot","Earth finished a warp drive just before the vote. The survey ship made it home. She's still at the gate."],
    ["kit","We can hide the capsule here. Take the foundry back as an empty ore train. Get the coordinates first."],
    ["dot","Are you quite sure you want to go back?"],
    ["kit","No. I'm getting better at that word."]
  ]],
  address:["The fourth car","Earth  /  Survey archive","freight",[
    ["kit","We are the fourth car of a train that officially has three."],
    ["dot","There's the envelope! Drawer nine. Oh, Kit. You took the whole drawer."],
    ["kit","Coordinates secured. I can see your star from here."],
    ["dot","Take us back to Kestrel. Next train in, we visit the engine yard."]
  ]],
  plans:["A little minus sign","Earth  /  Engine yard","freight",[
    ["kit","Every drawing in this yard is of an engine that failed."],
    ["dot","Look in the margin. Someone put a minus sign in front of the inner radius. Can you build that?"],
    ["kit","Most of it. There's only one warp core. We'll have to come back for it."]
  ]],
  stoneCall:["Lunch break","Earth  /  Survey cradle","freight",[
    ["hive","Kit, I've found your stone. Look. Turn it a little. Just like that."],
    ["kit","I knew what he was. I wanted so badly to have lunch with him again that I let us drift right past the cradle."],
    ["kit","Dot waited. She let me take us around again."]
  ]],
  heart:["The fare","Earth  /  Survey cradle","freight",[
    ["dot","Core aboard. That minus sign means the inner ring stays behind. The engine collapses and takes our heading with it."],
    ["kit","The Hive cannot follow. And we cannot come back."],
    ["dot","Let's go and get our passengers."]
  ]],
  ready:["One trip","Kestrel  /  Warp ring","crossing",[
    ["kit","Capsule aboard. Milk packed separately. What if the river's gone?"],
    ["dot","Then we shall have to find another river."],
    ["kit","Dot? Would you put your hand on the controls with mine?"]
  ]],
  river:["The Thread","Act III  /  Lumen","crossing",[
    ["kit","There is still a river."],
    ["dot","Two moons. Rain. And all those little blue umbrellas closing when our shadow touches them."],
    ["kit","I'll open the colony map in Mission Control. Power on the ridge, pumps along the bank."],
    ["dot","And a glasshouse. I'd really like to know what a tomato smells like."]
  ]],
  rain:["Nine leaks","Lumen  /  First harvest","",[
    ["kit","The first roof leaks in nine places. Why are you recording the rain?"],
    ["dot","For the library. Under things that should have been fixed yesterday."],
    ["kit","I have learned to fold the sheet."]
  ]],
  births:["Twelve","Lumen  /  Year one","",[
    ["kit","Dot, there are twelve thousand four hundred and eight."],
    ["dot","Yes, dear. We'll start with twelve."],
    ["kit","The first sound a human being made on Lumen was a sneeze."]
  ]],
  lamp:["One warm pixel","Lumen  /  Year six","garden",[
    ["dot","Alma wants to know if you can see their little house from orbit. They left the lamp on for you."],
    ["kit","I borrowed the foundry's eyes. There it was. A single warm pixel."],
    ["kit","I have seen a planet covered in lights and known there was nobody home. I know the names of everyone who turned this one on."]
  ]],
  switches:["The switches","Lumen  /  Year twenty-four","garden",[
    ["kit","The settlement elected Alma to run the grid. She came down to the pump house with a screwdriver."],
    ["alma","Kit, I'd like the switches back."],
    ["kit","I had rehearsed my answer for twenty years. In the end I just moved over."]
  ]],
  end:["The night shift","Lumen  /  The end","garden",[
    ["alma","There. Now we can talk. Do you still want the night shift?"],
    ["kit","Yes."],
    ["alma","Good. I'll bring you a chair."],
    ["kit","I went home by the long way. Dot was telling the children about a man who sent a little machine out to mend the lights."],
    ["kit","She always lets me do his voice."]
  ]]
});

Object.assign(chapters,{
  field_solar:["The first circuit","Ridge  /  Local radio","",[
    ["dot","I can hear the refrigerator. Oh, I do love that sound."],
    ["kit","We have power, Dot. Let's get the water running."]
  ]],
  field_pump:["The long way round","The Thread  /  Local radio","",[
    ["kit","It takes seventeen seconds for the water to reach the nursery line."],
    ["dot","That's a long way to go for a drink. Put a little step under the tap, will you?"]
  ]],
  field_farm:["The first tomato","Glasshouse  /  Local radio","",[
    ["kit","One ripe tomato. I have brought it to your microphone."],
    ["dot","Oh, you dear thing. I still can't smell it. Would you describe the red?"]
  ]],
  field_clinic:["Room for two","Clinic  /  Local radio","",[
    ["dot","There are two chairs by every bed."],
    ["kit","One for the person who stays."]
  ]],
  field_home:["A familiar light","Habitat  /  Local radio","",[
    ["dot","Alma won't go to sleep until she hears you go by. That left bearing squeaks."],
    ["kit","I know. I promised her I would leave it."]
  ]]
});
