import CommunityForum from "./CommunityForum";

/**
 * CommunityFeed — public alias for the Kisan Chaupal forum.
 * The feed UI is CommunityForum; this name exists so new surfaces
 * (e.g. disease-page community links) can import a stable "Feed" name.
 */
export default CommunityForum;
export { default as CommunityFeed } from "./CommunityForum";
